# @goodstate/sync-engine

Keeps a store in sync with storage, another tab or a server through a connector.

Apps install this package next to a connector package, such as [`@goodstate/indexdb-connector`](https://github.com/pchalupa/goodstate/tree/main/packages/indexdb-connector) or [`@goodstate/sse-connector`](https://github.com/pchalupa/goodstate/tree/main/packages/sse-connector), and build each engine with `new SyncEngine(store, connector)`. Use it to write your own connector too.

The package ships two agent skills in `skills/`: `goodstate-sync` teaches coding agents the engine lifecycle, how to choose connectors and how to recover a connection, and `goodstate-connector` teaches them to write a connector.

## Installation

```sh
npm install @goodstate/sync-engine
```

## Usage

A `SyncEngine` keeps a replica in sync with something outside it, such as storage, another tab, or a server. It takes the replica and a `Connector`, which moves batches of encoded entries over one wire. The engine handles connecting, merging and pushing, so every kind of sync is one engine class with a different connector. A new engine is idle, so add listeners before you call `connect()`.

```ts
import { SseConnector } from "@goodstate/sse-connector";
import { SyncEngine } from "@goodstate/sync-engine";

const remote = new SyncEngine(store, new SseConnector(new URL("https://example.com/sync")));

remote.onError((error) => console.error(error));
remote.connect();
```

`remote.connector` is the connector you passed in, typed as `SseConnector`. The engine sets its `delegate`, so don't replace it, and let the engine call `open`, `send` and `close`.

### Writing a connector

To sync with a new kind of storage or wire, write a `Connector` and pass it to `SyncEngine`. Don't extend `SyncEngine`.

[`SseConnector`](https://github.com/pchalupa/goodstate/blob/main/packages/sse-connector/src/sse-connector.ts) from `@goodstate/sse-connector` is a complete one over server-sent events and `fetch`. Its `open` resolves on the server's first event, it reconnects dropped streams itself and calls `connectorDidClose` only when it gives up. A smaller sketch over a `WebSocket`:

```ts
import { SyncEngine } from "@goodstate/sync-engine";
import type { Entries, Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";

class WebSocketConnector implements Connector {
	public delegate?: ConnectorDelegate;
	private readonly url: URL;
	private socket?: WebSocket;

	constructor(url: URL) {
		this.url = url;
	}

	public open(signal: AbortSignal): Promise<void> {
		return new Promise((resolve, reject) => {
			const socket = new WebSocket(this.url);
			let opened = false;

			this.socket = socket;
			socket.onmessage = (event) => {
				this.delegate?.connectorDidReceive(JSON.parse(event.data));

				if (!opened) {
					opened = true;
					resolve();
				}
			};
			socket.onclose = () => {
				if (signal.aborted) return;

				if (opened) this.delegate?.connectorDidClose();
				else reject(new Error("The socket closed before the first state arrived"));
			};
			signal.addEventListener(
				"abort",
				() => {
					socket.close();
					reject(signal.reason);
				},
				{ once: true },
			);
		});
	}

	public async send(entries: Entries): Promise<void> {
		this.socket?.send(JSON.stringify(entries));
	}

	public close(): void {
		this.socket?.close();
	}
}

const remote = new SyncEngine(store, new WebSocketConnector(new URL("wss://example.com/sync")));
```

A storage connector reads the saved state in `open` and writes each batch in `send`. `open` receives the names of the replica's roots, so it knows what to read. This one keeps each root under its own `localStorage` key and merges what other tabs write:

```ts
class LocalStorageConnector implements Connector {
	public delegate?: ConnectorDelegate;

	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		const saved: Record<string, unknown> = {};

		for (const name of roots) {
			const item = localStorage.getItem(name);

			if (item !== null) saved[name] = JSON.parse(item);
		}

		this.delegate?.connectorDidReceive(saved);

		addEventListener(
			"storage",
			(event) => {
				if (event.key !== null && event.newValue !== null && roots.includes(event.key)) {
					this.delegate?.connectorDidReceive({ [event.key]: JSON.parse(event.newValue) });
				}
			},
			{ signal },
		);
	}

	public async send(entries: Entries): Promise<void> {
		for (const [name, entry] of Object.entries(entries)) localStorage.setItem(name, JSON.stringify(entry));
	}

	public close(): void {}
}
```

The listener is removed through the `signal` that `open` receives, so `close` has nothing to do.

- `open(signal, roots)` hands any initial state to `connectorDidReceive` and then resolves. It rejects when the connector can't connect. `signal` aborts when the engine closes the connection, and `roots` names the replica's schema roots. A network connector can ignore `roots`.
- `send(entries)` sends one batch: the full state after connecting, then the entries each change touched. It rejects when the batch doesn't get through. The engine never calls `send` while an earlier batch is unsettled, so a connector doesn't need to order its own writes.
- `close()` ends the connection. The engine calls it when it disconnects or is disposed. It should make a `send` in flight settle, for example by aborting its request, because the next connection's sends wait for it.
- `connectorDidReceive(entries)` merges a batch in one change. A batch that can't be decoded goes to `onError`, and the engine stays connected. That includes the state delivered during `open`, so the engine then pushes its own state over it.
- `connectorDidReconnect()` tells the engine the connector reconnected or reloaded by itself and delivered its state again, so the engine pushes its full state. Changes that failed to send while the connection was down reach the far side this way. A storage connector calls it after it reopens a database that another tab upgraded.
- `connectorDidFail(error)` reports a problem the connector recovered from to `onError`.
- `connectorDidClose()` means the connector gave up, so the engine moves to `"disconnected"`. Don't call it from `close()`.

Each package's tests show how to test a connector in Node, with a fake or in-process wire.

### Replica

The engine syncs any object that matches the `Replica` interface from `@goodstate/sync-engine/replica`. A `Store` from [`@goodstate/store`](https://github.com/pchalupa/goodstate/tree/main/packages/store) matches it, so you can pass one directly. The engine doesn't import `@goodstate/store` or `@goodstate/entities`.

```ts
import type { Unsubscribe } from "@goodstate/observable/observable";

interface Replica {
	readonly schema: { readonly properties: Readonly<Record<string, unknown>> };
	encode(roots: readonly string[]): { readonly data: Readonly<Record<string, unknown>> };
	merge(entries: Readonly<Record<string, unknown>>): void;
	onChange(listener: (roots: readonly string[]) => void): Unsubscribe;
}
```

- `schema.properties` names the roots the engine passes to `open` and accepts. Only the keys are read.
- `encode(roots).data` holds the entries of the named roots, keyed by name. The engine calls it when it sends a batch, with every root after connecting and then with the roots that changed.
- `merge(entries)` applies received entries, keyed by name, as one change.
- `onChange(listener)` reports the names of the roots each change touched, so the engine can push them.

### Lifecycle

`connect()` runs these steps in order:

1. `connector.open(signal, roots)` sets up the connection. The initial state it hands to `connectorDidReceive` is merged with one `merge` call.
2. The engine is connected. It calls `connector.send(entries)` with the entries of every root, then with the entries of the roots that changed, on the microtask after each change.

`connector.close()` runs when the connection ends or the engine is disposed. The engine merges received entries keyed by name with one `merge` call and ignores names that are not in the replica's schema. Entries are opaque to the engine. It passes on whatever the replica produces, so a value that went through `JSON.stringify` merges back as is.

If `open` rejects, the engine reports the error to `onError` and moves to the `"disconnected"` state.

The engine sends one batch at a time. Changes made in the same tick, or while a batch is in flight, go out together as the next batch. The engine encodes a root when it sends it, so a batch holds the latest entry of each root. If `send` rejects, the engine reports the error once for the whole batch and stays connected. The batch's roots go out with the next change, `connectorDidReconnect`, `flush()` or a new connection. A batch that fails while the engine isn't connected isn't reported. Its roots can still go out on the next connection, which is harmless because each entry is a root's full state.

### Waiting for the initial state

Code without a reactive UI, such as a script or a server render, awaits `ready()` to know the initial state is merged:

```ts
sync.connect();
await sync.ready({ signal: AbortSignal.timeout(5_000) });

render(store.query((state) => state.boards));
```

`ready()` waits while the engine is idle or connecting and resolves once it connects. It rejects when the engine disconnects or is disposed, or when `signal` aborts. The error behind a failed attempt goes to `onError`.

### Waiting for sends

A server that acknowledges a write awaits `flush()` to know the change reached the connector's storage:

```ts
store.merge(entries);
await sync.flush();
```

`flush()` resolves once every change made before it has been delivered, including roots left from an earlier failure. It doesn't wait for later changes. So when you shut down, stop making changes first, then await `flush()` and call `dispose()`. A change made while that last `flush()` waits can get lost.

It rejects when the batch with these changes fails, and that failure also goes to `onError`. The roots go out again with the next batch. When a batch that was already in flight fails, `flush()` doesn't reject yet, because it sends that batch's roots again together with these changes.

It rejects with a `SyncEngineNotConnectedError` from `@goodstate/sync-engine/errors/sync-engine-not-connected-error` when the engine isn't connected, or when the connection closes before the changes are delivered and the engine hasn't connected again by then. `SyncEngineNotConnectedError` extends `SyncEngineError` from `@goodstate/sync-engine/errors/sync-engine-error`.

### Observing the connection

```ts
sync.onStateChange((state) => {
	if (state === "disconnected") setTimeout(() => sync.retry(), 5_000);
});

sync.onError((error) => console.error(error));
```

Don't call `flush()` or change the store right in an `onError` listener. Both send the failed roots again at once, and that can repeat for as long as sending fails. Wait first, for example with `setTimeout`.

`dispose()` stops the engine for good.
