import type { Entries, Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";

import { IndexDb } from "./index-db";

/**
 * Persists each root in its own IndexedDB object store.
 *
 * @example
 * import { IndexDbConnector } from "@goodstate/indexdb-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * new SyncEngine(store, new IndexDbConnector("my-app")).connect();
 */
export class IndexDbConnector implements Connector {
	/** Set by the `SyncEngine` that owns this connector. */
	public delegate?: ConnectorDelegate;

	readonly #indexDb: IndexDb;
	#roots: readonly string[] = [];
	#signal?: AbortSignal;
	#reopening?: Promise<void>;

	/**
	 * Opens the database on connection.
	 *
	 * @param name Defaults to `goodstate-default`, shared across apps on the origin.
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

	/** Waits for the database to reopen if needed, creates missing stores and delivers saved roots in one batch. */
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

	/** Writes one transaction per batch, waiting for any pending database upgrade. */
	public async send(entries: Entries): Promise<void> {
		if (this.#reopening) await this.#reopening;

		await this.#indexDb.set(entries);
	}

	/** Subsequent sends reject with `IndexDbUninitializedError` until the database reopens. */
	public close(): void {
		this.#indexDb.close();
	}

	async #load(): Promise<Record<string, unknown>> {
		await this.#indexDb.init(this.#roots);

		return this.#indexDb.get(this.#roots);
	}

	/** A version change forces a reload. Failure disconnects the engine. */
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
