---
"@goodstate/sync-engine": major
---

`SyncEngine` is now one concrete class that takes a replica and a `Connector`, so syncing with a new kind of storage or wire means writing a connector that moves batches of encoded entries instead of a whole engine.

```ts
import { SyncEngine } from "@goodstate/sync-engine";

const remote = new SyncEngine(store, connector);

remote.onError((error) => console.error(error));
remote.connect();
```

The new `@goodstate/sync-engine/connector` entry point exports the `Connector` and `ConnectorDelegate` interfaces and the `Entries` type, a batch of encoded entries keyed by root name. `open(signal, roots)` receives the names of the replica's roots, hands any initial state to `connectorDidReceive` and then resolves. The engine merges what the connector receives in one change, sends the full state on connect and one batch per change after that, pushes the full state again on `connectorDidReconnect`, reports `connectorDidFail` and batches that can't be decoded to `onError`, and disconnects on `connectorDidClose`.

`SyncEngine` can no longer be extended: the `open`, `close`, `push` and `pull` hooks, `receive`, and the protected `session`, `errors` and `replica` are gone. Move a custom engine's code into a `Connector`:

- `open(signal)` and `pull(name)` become `open(signal, roots)`, which reads every root and hands the saved state to `connectorDidReceive` in one batch before it resolves.
- `push(entries)` becomes `send(entries)`, and `close()` stays `close()`.
- `this.receive(entries)` becomes `this.delegate?.connectorDidReceive(entries)`.
- `this.session.drop()` becomes `this.delegate?.connectorDidClose()`.
- `this.session.reopen()` becomes reloading the state, handing it to `connectorDidReceive`, then calling `this.delegate?.connectorDidReconnect()`.

```ts
// Before
class FileSync extends SyncEngine {
	protected async open(): Promise<void> {}
	protected close(): void {}
	protected pull(name: string): Promise<unknown> {
		return files.read(name);
	}
	protected async push(entries: Readonly<Record<string, unknown>>): Promise<void> {
		for (const [name, entry] of Object.entries(entries)) await files.write(name, entry);
	}
}

const sync = new FileSync(store);

// After
class FileConnector implements Connector {
	public delegate?: ConnectorDelegate;

	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		const saved: Record<string, unknown> = {};

		for (const name of roots) {
			const entry = await files.read(name);

			if (entry !== undefined) saved[name] = entry;
		}

		if (!signal.aborted) this.delegate?.connectorDidReceive(saved);
	}
	public async send(entries: Entries): Promise<void> {
		for (const [name, entry] of Object.entries(entries)) await files.write(name, entry);
	}
	public close(): void {}
}

const sync = new SyncEngine(store, new FileConnector());
```
