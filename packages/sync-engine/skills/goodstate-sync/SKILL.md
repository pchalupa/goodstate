---
name: goodstate-sync
description: Use when persisting or syncing a Goodstate store with `SyncEngine` from `@goodstate/sync-engine`, such as saving state offline to IndexedDB or localStorage, syncing between tabs, syncing with a server over SSE, or handling engine errors, `ready()`, `retry()` and reconnecting.
---

# Goodstate sync

Read the `goodstate` skill first: it teaches the store, `mutate` and how replicas merge, and this skill assumes all three. A `SyncEngine` attaches persistence or sync to a store from outside. Like a Yjs provider, it attaches a transport to a CRDT replica. Unlike Firebase listeners or a pull/push loop, it never resolves conflicts: the store merges everything it receives.

## Mental model

- **An engine is one replica joined to one wire.** `new SyncEngine(store, connector)` takes any `Store` and a connector that moves batches of encoded entries over one wire: a database, a channel or a server. Every kind of sync is the same engine with another connector.
- **Several engines share one store.** Persistence, tabs and a server are three engines on the same store. They don't know about each other, and merging the same entries twice is harmless, so they need no ordering or coordination.
- **An engine starts idle and moves through five states.** `connect()` leaves `idle` for `connecting`. The connector then loads the initial state, which the engine merges in one change, and the engine becomes `connected`. It pushes its full state, then the roots each change touched, one batch at a time.

  | State          | Meaning                                                                  |
  | -------------- | ------------------------------------------------------------------------ |
  | `idle`         | Created, not connected. Nothing loads or saves.                          |
  | `connecting`   | The connector is opening and loading the initial state.                  |
  | `connected`    | Merging what arrives and pushing what changes.                           |
  | `disconnected` | The attempt failed or the connector gave up. Local edits stay in memory. |
  | `disposed`     | Stopped for good. It can't connect again.                                |

- **The app owns recovery.** An engine never retries by itself. A failed attempt or a dropped connection leaves it `disconnected` until you call `retry()`. A failed send is reported and the engine stays connected, and those roots go out with the next change, `flush()` or a new connection.
- **Errors go only to `onError`.** With no listener they are dropped.

## Step 1: Build the engines, add listeners, then connect

Create the store and its engines once, at module scope. Name the databases and channels after the app. The defaults are all `goodstate-default`, so two apps on one origin would share them.

```ts
import { BroadcastConnector } from "@goodstate/broadcast-connector";
import { IndexDbConnector } from "@goodstate/indexdb-connector";
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";

const schema = new Schema({ todos: array(object({ id: string(), title: string() })) });

export const store = new Store(schema);

const persistence = new SyncEngine(store, new IndexDbConnector("my-app"));
const tabs = new SyncEngine(store, new BroadcastConnector("my-app"));

for (const engine of [persistence, tabs]) {
	engine.onError((error) => console.error(error));
	engine.onStateChange((state) => console.debug("sync", state));
	engine.connect();
}
```

- Add `onError` and `onStateChange` before `connect()`. `connect()` moves the engine to `connecting` synchronously, so a listener added after it misses that state change, and an error raised before the listener exists reaches nobody.
- A UI doesn't wait for the engines. The store is usable at once and shows saved state when it merges.
- `engine.connector` is the connector you passed in, with its own type.

## Step 2: Choose the connectors

Install each connector package next to `@goodstate/sync-engine` and `@goodstate/store`. Each package's README has the details.

| Connector                                                               | Use it for                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `IndexDbConnector(name)` from `@goodstate/indexdb-connector`            | Persisting on the device. One object store per root, one transaction per change. Pair it with `BroadcastConnector` for tabs.                                                                                                                       |
| `LocalStorageConnector(name)` from `@goodstate/local-storage-connector` | Small state such as settings or drafts, about 5 MiB per origin. It persists and shares changes between tabs through the `storage` event.                                                                                                           |
| `FileSystemConnector(file)` from `@goodstate/file-system-connector`     | Persisting to one file on disk in Node, which your app opens with `open()` from `node:fs/promises`. It overwrites the whole file on every save, so run one engine per file. Await its `flush()` and call `dispose()` before you start another one. |
| `BroadcastConnector(name)` from `@goodstate/broadcast-connector`        | Sharing between tabs, windows and workers on one origin. It holds no state, so connecting loads nothing and it never persists.                                                                                                                     |
| `SseConnector(url)` from `@goodstate/sse-connector`                     | Syncing with a server that serves the two sync routes (see `goodstate-server`).                                                                                                                                                                    |
| `RedisConnector` and `DurableObjectConnector`                           | Server side only: keeping a server's store in Redis or a Durable Object. Read `goodstate-server`, not this skill.                                                                                                                                  |

- Persist and share tabs with `IndexDbConnector` plus `BroadcastConnector`, two engines. `LocalStorageConnector` alone does both for small state.
- `SseConnector` uses the global `EventSource`. In Node, run with `node --experimental-eventsource`.

## Step 3: Recover a server connection

`SseConnector` reconnects a dropped stream itself and gives up only when the server answers with an error. Then the engine is `disconnected`. The same pattern applies to any engine, for example one whose `IndexDbConnector` can't open the database. Call `retry()` to try again and `reconnect()` to replace a connection that still reports `connected`. `reconnect()` closes the connector, opens it again, merges the initial state and pushes the full state, and `retry()` does that only from `disconnected`.

```ts
import type { Schema } from "@goodstate/schema";
import { SseConnector } from "@goodstate/sse-connector";
import type { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";

export function connectRemote<StoreSchema extends Schema>(store: Store<StoreSchema>): SyncEngine<SseConnector> {
	const remote = new SyncEngine(store, new SseConnector(new URL("/sync", location.origin)));

	remote.onError((error) => console.error(error));
	remote.onStateChange((state) => {
		if (state === "disconnected") setTimeout(() => remote.retry(), 5_000);
	});
	addEventListener("online", () => remote.reconnect());
	remote.connect();

	return remote;
}
```

- Call `retry()` from the state listener, as above, or from a wake signal such as `online` or the tab becoming visible. Wait before you retry: an immediate retry against a server that keeps refusing loops. Calling `flush()` or changing the store right in an `onError` listener loops too, because both send the failed roots again at once.
- Don't call `reconnect()` straight from `onError`. A peer that rejects every push makes each new connection's full push fail again. [`reconnect-with-backoff.ts`](https://github.com/pchalupa/goodstate/blob/main/examples/react/src/modules/sync/reconnect-with-backoff.ts) in the example app shows a jittered, doubling delay.
- `dispose()` stops an engine for good, and a disposed engine can't connect again. Build a new one. Skip it for engines that live as long as the page. Use it for engines tied to a component or a request.

## Step 4: Wait for the initial state in scripts and server renders

Code without a reactive UI, such as a script, an agent or a server render, awaits `ready()` before it reads or writes. It resolves once the engine is connected and has merged its initial state. It rejects when the engine disconnects, is disposed or `signal` aborts, and the error behind a failed attempt goes to `onError`.

```ts
import { array, object, Schema, string } from "@goodstate/schema";
import { SseConnector } from "@goodstate/sse-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";

const schema = new Schema({ users: array(object({ id: string(), name: string() })) });

export async function run(userId: string): Promise<void> {
	const store = new Store(schema);
	const sync = new SyncEngine(store, new SseConnector(new URL("http://localhost:3001/sync")));

	sync.onError((error) => console.error(error));
	sync.connect();

	try {
		await sync.ready({ signal: AbortSignal.timeout(5_000) });

		if (!store.query((state) => state.users.some(({ id }) => id === userId))) {
			store.mutate((draft) => {
				draft.users.push({ id: userId, name: "Agent" });
			});
		}

		await sync.flush();
	} finally {
		sync.dispose();
	}
}
```

- The `finally` disposes the engine on every exit, including when `ready()` times out: the timeout only stops the wait, and the engine keeps its connection until disposed.
- `flush()` resolves once every change made before it has reached the connector, so a server that acknowledges a write awaits it after merging. It doesn't wait for later changes, so a process that shuts down stops making changes before its last `flush()`. It rejects with the connector's error when the batch with these changes fails, and with `SyncEngineNotConnectedError` (from `@goodstate/sync-engine/errors/sync-engine-not-connected-error`) when the engine isn't connected or the connection closes before delivery. `SyncEngineNotConnectedError` extends `SyncEngineError`. `ready()` rejects with a plain `Error` when the engine disconnects and with an `AbortError` when it is disposed, and with the signal's reason when `signal` aborts.
- A server keeps one long-lived engine and awaits `ready()` per request. The Redis and Durable Object flow is in `goodstate-server`.

## Wrong patterns

**Forgetting `connect()`.**

```ts
const sync = new SyncEngine(store, new IndexDbConnector("my-app"));
sync.onError((error) => console.error(error));
```

A new engine is idle: nothing loads, nothing saves, and `ready()` waits forever. Call `sync.connect()` once the listeners exist.

**Adding listeners after `connect()`.**

```ts
const sync = new SyncEngine(store, new IndexDbConnector("my-app"));

sync.connect();
sync.onStateChange((state) => console.debug("sync", state));
```

`connect()` moves the engine to `connecting` synchronously, so this listener never sees that change. An error raised before `onError` exists is dropped too. Register `onError` and `onStateChange` first, then `connect()`, as in Step 1.

**Extending `SyncEngine`.**

```ts
class MySync extends SyncEngine {
	public override connect(): void {
		super.connect();
		this.startPolling();
	}
}
```

The engine is composed from a connector and isn't a base class. To sync over a transport no connector covers, write a connector with the `goodstate-connector` skill and pass it to `new SyncEngine`.

**Replacing the delegate or calling the connector yourself.**

```ts
const sync = new SyncEngine(store, connector);

sync.connector.delegate = { connectorDidReceive: (entries) => store.merge(entries) };
await sync.connector.open(new AbortController().signal, ["todos"]);
await sync.connector.send(store.encode().data);
```

The engine sets `connector.delegate` and is the only caller of `open`, `send` and `close`. Replacing the delegate silences its merging, and calling them directly breaks its one-batch-at-a-time sending. Drive the engine with `connect()`, `retry()`, `reconnect()`, `flush()` and `dispose()`.

**Writing before `ready()` in a script.**

```ts
sync.connect();

if (!store.query((state) => state.users.some(({ id }) => id === userId))) {
	store.mutate((draft) => {
		draft.users.push({ id: userId, name: "Agent" });
	});
}
```

The store starts at the schema defaults, and the server's state isn't merged yet. The check sees an empty list, so the script adds a second row for a user the server already has. Await `sync.ready()` before reading or writing, as in Step 4.

**Expecting the engine to reconnect after `"disconnected"`.**

```ts
const sync = new SyncEngine(store, new SseConnector(new URL("/sync", location.origin)));

sync.onError((error) => console.error(error));
sync.connect();
```

In a long-lived client nothing here calls `retry()`. A failed attempt or a connector that gives up leaves the engine `disconnected`, and it stays there: local edits keep working and nothing syncs. Call `retry()` from an `onStateChange` listener after a delay, as in Step 3. A script differs: it awaits `ready()`, which rejects on `disconnected`, so it can fail fast instead.

## Full API

Read `node_modules/@goodstate/sync-engine/README.md`, and the README of each connector package.
