import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";

import type { DurableObjectStorage } from "./durable-object-storage";

export type { DurableObjectStorage } from "./durable-object-storage";

/**
 * Persists a replica in a Durable Object's storage, one key per root.
 *
 * @example
 * const sync = new SyncEngine(store, new DurableObjectConnector(ctx.storage));
 *
 * sync.onError((error) => console.error(error));
 * sync.connect();
 * await sync.ready();
 */
export class DurableObjectConnector implements Connector {
	public delegate?: ConnectorDelegate;
	private storage: DurableObjectStorage;

	constructor(storage: DurableObjectStorage) {
		this.storage = storage;
	}

	/** Reads every stored root and hands them to the engine in one batch. */
	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		const stored = await this.storage.get([...roots]);

		if (!signal.aborted) this.delegate?.connectorDidReceive(Object.fromEntries(stored));
	}

	/** Writes the provided roots in one `put`, each under its own key. */
	public async send(entries: Entries): Promise<void> {
		if (Object.keys(entries).length) await this.storage.put({ ...entries });
	}

	public close(): void {}
}
