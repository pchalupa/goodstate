import type { Entries, Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";

import { IndexDb } from "./index-db";

/**
 * Connector that persists entries in IndexedDB, one object store per root, and loads them back on open.
 *
 * @example
 * import { IndexDbConnector } from "@goodstate/indexdb-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * new SyncEngine(store, new IndexDbConnector("my-app")).connect();
 */
export class IndexDbConnector implements Connector {
	/** Receiver of this connector's reports, set by the `SyncEngine` that drives it. */
	public delegate?: ConnectorDelegate;

	readonly #indexDb: IndexDb;
	#roots: readonly string[] = [];
	#signal?: AbortSignal;
	#reopening?: Promise<void>;

	/**
	 * Creates a connector that opens the database named `name` once the engine connects.
	 *
	 * @param name Database name. The default, `goodstate-default`, is shared by every app on the origin.
	 */
	constructor(name = "goodstate-default") {
		this.#indexDb = new IndexDb(name);
		this.#indexDb.delegate = {
			indexDbDidChangeVersion: () => {
				this.#reopening = this.#reopen().finally(() => {
					this.#reopening = undefined;
				});
			},
			indexDbDidDelete: () => this.delegate?.connectorDidClose(),
		};
	}

	/**
	 * Waits for a reopen in progress, creates a store for every missing root, then hands every stored entry to
	 * `connectorDidReceive` in one batch.
	 */
	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		this.#roots = roots;
		this.#signal = signal;

		if (this.#reopening) await this.#reopening;

		if (!signal.aborted) {
			const entries = await this.#load();

			if (signal.aborted) this.#indexDb.close();
			else this.delegate?.connectorDidReceive(entries);
		}
	}

	/** Writes the batch in one transaction, after a reopen in progress. */
	public async send(entries: Entries): Promise<void> {
		if (this.#reopening) await this.#reopening;

		await this.#indexDb.set(entries);
	}

	/** Closes the database, so a later `send` rejects with `IndexDbUninitializedError`. */
	public close(): void {
		this.#indexDb.close();
	}

	/** Opens the database, adding a store for every new root, and reads every root. */
	async #load(): Promise<Record<string, unknown>> {
		await this.#indexDb.init(this.#roots);

		return this.#indexDb.get(this.#roots);
	}

	/** Reloads after another connection changed the database version, or gives up when that fails. */
	async #reopen(): Promise<void> {
		const signal = this.#signal;

		if (!signal || signal.aborted) return;

		try {
			const entries = await this.#load();

			if (signal.aborted) {
				this.#indexDb.close();
			} else {
				this.delegate?.connectorDidReceive(entries);
				this.delegate?.connectorDidReconnect();
			}
		} catch (error) {
			if (!signal.aborted) {
				this.delegate?.connectorDidFail(error);
				this.delegate?.connectorDidClose();
			}
		}
	}
}
