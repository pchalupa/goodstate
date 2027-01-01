# @goodstate/sync-engine

Keep a store in sync with one destination per engine. Attach several engines to the same store for persistence, tabs and a server.

## Installation

This example uses [server-sent events](https://github.com/pchalupa/goodstate/tree/main/packages/sse-connector#server-endpoints). For local persistence, install a storage connector such as [IndexedDB](https://github.com/pchalupa/goodstate/tree/main/packages/indexdb-connector) in place of the SSE connector.

```sh
npm install @goodstate/sync-engine @goodstate/sse-connector @goodstate/store
```

## Usage

Use the [store exported from `store.ts`](https://github.com/pchalupa/goodstate/tree/main/packages/store#usage). Serve `/sync` on the same origin with the same schema. Register listeners before `connect()` so you catch the first errors and state changes.

```ts
import { SseConnector } from "@goodstate/sse-connector";
import { SyncEngine } from "@goodstate/sync-engine";

import { store } from "./store";

const sync = new SyncEngine(store, new SseConnector(new URL("/sync", location.origin)));

sync.onError((error) => console.error(error));
sync.onStateChange((state) => {
	if (state === "disconnected") setTimeout(() => sync.retry(), 5_000);
});
sync.connect();
```

### Waiting for the initial state

A reactive UI can render immediately. In a script or server render, wait for the initial merge before reading.

```ts
await sync.ready({ signal: AbortSignal.timeout(5_000) });
console.log(store.query((state) => state.todos));
```

`ready()` waits while idle or connecting. It rejects on disconnection, disposal or cancellation. Aborting the wait leaves the engine running. The original connection error goes to `onError`.

### Observing the connection

Read `sync.state` for the current state. `onStateChange` reports transitions. Both listener methods return an unsubscribe function.

| State          | What happens                                      | Action                                          |
| -------------- | ------------------------------------------------- | ----------------------------------------------- |
| `idle`         | No reads or writes                                | Call `connect()`                                |
| `connecting`   | The connector opens and delivers initial state    | Await `ready()` if needed                       |
| `connected`    | The engine merges incoming data and sends changes | Use `reconnect()` to replace a stale connection |
| `disconnected` | Opening failed or the connector gave up           | Call `retry()` or `reconnect()`                 |
| `disposed`     | This engine has stopped permanently               | Create a new engine                             |

The engine never schedules retries itself. A connector can reconnect on its own. `connect()` acts only while idle and `retry()` only while disconnected.

### Waiting for sends

Await `sync.flush()` before acknowledging a write. At shutdown, stop making changes first.

```ts
await sync.flush();
sync.dispose();
```

`flush()` waits for changes made before the call, including roots pending after a failure. Later edits can be lost on disposal.

| Failure                                        | Result                                                                              |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| Engine isn't connected when you call `flush()` | Rejects immediately with `SyncEngineNotConnectedError`.                             |
| Connection drops during delivery               | Rejects with `SyncEngineNotConnectedError` if still offline when delivery finishes. |
| The batch with your edits fails                | Rejects with the send error. While connected, `onError` receives it too.            |
| An earlier batch fails                         | Retries its roots with your edits. That attempt determines the result.              |

Import `SyncEngineNotConnectedError` from `@goodstate/sync-engine/errors/sync-engine-not-connected-error`. It extends `SyncEngineError` from `@goodstate/sync-engine/errors/sync-engine-error`.

**Avoid retry loops.** Calling `flush()` or changing the store inside `onError` can immediately resend the failed batch. Schedule a delayed retry instead.

## Lifecycle

1. `connect()` opens the connector and merges the initial state. If opening fails, the engine reports the error and disconnects.
2. The engine sends every root, then only changed roots. Edits in the same tick or during a send share the next batch. Each root is encoded at send time.
3. A failed send leaves the engine connected. Failed roots go out with the next change, `flush()`, connector recovery or a new connection. A failure that settles while disconnected stays pending without an error notification.
4. Disconnecting or disposing aborts the connection signal and closes the connector.

## Writing a connector

Implement `Connector` and pass it to `new SyncEngine(store, connector)`. The typed `sync.connector` is the instance you passed in. The engine owns its `delegate` and calls its methods.

| Method                | Contract                                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `open(signal, roots)` | Deliver initial entries before resolving. Reject if opening fails. Storage can use the schema root names to select keys. |
| `send(entries)`       | Deliver one batch or reject. The engine waits for each send to settle before starting another.                           |
| `close()`             | Release resources and settle pending sends so a later connection can send.                                               |

| Delegate call                  | Effect                                                                                                                                                            |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `connectorDidReceive(entries)` | Merge known roots as one change. Decode errors go to `onError`. Even on initial decode failure, the engine can connect and overwrite the source with local state. |
| `connectorDidReconnect()`      | After the connector reopens and reloads state on its own, request a full push.                                                                                    |
| `connectorDidFail(error)`      | Report a recoverable error to `onError`.                                                                                                                          |
| `connectorDidClose()`          | Signal that the connector gave up. Never call this from `close()`.                                                                                                |

### Network example

A WebSocket server must send a snapshot first. This sketch assumes valid JSON batches. WebSocket `send` only queues bytes. Add acknowledgements if `flush()` must confirm receipt.

```ts
import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";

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
				opened = true;
				resolve();
			};
			socket.onclose = () => {
				if (signal.aborted) return;
				if (opened) this.delegate?.connectorDidClose();
				else reject(new Error("The socket closed before the first state arrived"));
			};
			signal.addEventListener("abort", () => reject(signal.reason), { once: true });
		});
	}

	public async send(entries: Entries): Promise<void> {
		if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(entries));
		else throw new Error("The socket is closed");
	}

	public close(): void {
		this.socket?.close();
	}
}
```

See [`SseConnector`](https://github.com/pchalupa/goodstate/blob/main/packages/sse-connector/src/sse-connector.ts) for stream recovery and HTTP pushes.

### Storage example

This sketch reserves one `localStorage` key per root. Aborting the signal removes the listener.

```ts
import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";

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

See the [local storage tests](https://github.com/pchalupa/goodstate/blob/main/packages/local-storage-connector/src/local-storage-connector.test.ts) for an in-process test setup.

## Replica

A `Store` implements `Replica` from `@goodstate/sync-engine/replica`. You can also supply your own object. Entries are opaque to the engine and should survive a JSON round trip.

| Member               | Required behavior                                             |
| -------------------- | ------------------------------------------------------------- |
| `schema.properties`  | Name the roots with the keys of this object.                  |
| `encode(roots).data` | Return a record of the requested entries keyed by root name.  |
| `merge(entries)`     | Apply incoming entries as one change.                         |
| `onChange(listener)` | Report changed root names and return an unsubscribe function. |

[Agent skills](https://github.com/pchalupa/goodstate#agent-skills) · `goodstate-sync` · `goodstate-connector`
