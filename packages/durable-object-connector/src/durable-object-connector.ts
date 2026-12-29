import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";

import type { DurableObjectStorage } from "./durable-object-storage";

export type { DurableObjectStorage } from "./durable-object-storage";

/**
 * Connector that persists a replica in a Durable Object's storage, one key per root.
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
	/** Receiver of this connector's reports, set by the `SyncEngine` that drives it. */
	public delegate?: ConnectorDelegate;

	readonly #storage: DurableObjectStorage;

	constructor(storage: DurableObjectStorage) {
		this.#storage = storage;
	}

	/** Reads every stored root and hands them to the engine in one batch. */
	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		const stored = await this.#storage.get([...roots]);

		if (!signal.aborted) this.delegate?.connectorDidReceive(Object.fromEntries(stored));
	}

	/** Writes the provided roots in one `put`, each under its own key. */
	public async send(entries: Entries): Promise<void> {
		if (Object.keys(entries).length) await this.#storage.put({ ...entries });
	}

	/** Does nothing, since reading and writing storage needs no open connection. */
	public close(): void {}
}
