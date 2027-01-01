import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";

import type { DurableObjectStorage } from "./durable-object-storage";

export type { DurableObjectStorage } from "./durable-object-storage";

/**
 * Saves each root under its own key in Durable Object storage.
 *
 * @example
 * import { DurableObjectConnector } from "@goodstate/durable-object-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * const sync = new SyncEngine(store, new DurableObjectConnector(ctx.storage));
 *
 * sync.onError((error) => console.error(error));
 * sync.connect();
 * await sync.ready();
 */
export class DurableObjectConnector implements Connector {
	/** Set by the `SyncEngine` that owns this connector. */
	public delegate?: ConnectorDelegate;

	readonly #storage: DurableObjectStorage;

	constructor(storage: DurableObjectStorage) {
		this.#storage = storage;
	}

	/** Delivers all saved roots in one batch. */
	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		const stored = await this.#storage.get([...roots]);

		if (!signal.aborted) this.delegate?.connectorDidReceive(Object.fromEntries(stored));
	}

	/** Writes the batch atomically with one `put`. */
	public async send(entries: Entries): Promise<void> {
		if (Object.keys(entries).length) await this.#storage.put({ ...entries });
	}

	/** No connection to release. */
	public close(): void {}
}
