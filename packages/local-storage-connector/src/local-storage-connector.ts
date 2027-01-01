import type { Entries, Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";

import { LocalStorage } from "./local-storage";

/**
 * Persists each root in `localStorage` and listens for writes from other tabs.
 *
 * @example
 * import { LocalStorageConnector } from "@goodstate/local-storage-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * new SyncEngine(store, new LocalStorageConnector("my-app")).connect();
 */
export class LocalStorageConnector implements Connector {
	/** Set by the `SyncEngine` that owns this connector. */
	public delegate?: ConnectorDelegate;

	readonly #storage: LocalStorage;

	/**
	 * Stores roots under `<name>:<root>`.
	 *
	 * @param name Defaults to `goodstate-default`, shared across apps on the origin.
	 */
	constructor(name = "goodstate-default") {
		this.#storage = new LocalStorage(name);
		this.#storage.delegate = {
			localStorageDidChange: (root, entry) => this.delegate?.connectorDidReceive({ [root]: entry }),
			localStorageDidFail: (error) => this.delegate?.connectorDidFail(error),
		};
	}

	/** Starts listening before loading saved roots so concurrent writes reach the engine. */
	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		this.#storage.listen(signal);

		const entries: Record<string, unknown> = {};

		for (const root of roots) {
			const entry = this.#storage.get(root);

			if (entry !== undefined) entries[root] = entry;
		}

		this.delegate?.connectorDidReceive(entries);
	}

	/** Stores each root as a separate JSON value. */
	public async send(entries: Entries): Promise<void> {
		for (const key in entries) {
			const entry = entries[key];

			this.#storage.set(key, entry);
		}
	}

	/** Aborting the `open` signal already stopped the listener. */
	public close(): void {}
}
