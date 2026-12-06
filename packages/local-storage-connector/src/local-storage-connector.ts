import type { Entries, Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";

import { LocalStorage } from "./local-storage";

/**
 * Persists entries in `localStorage`, one key per root, and delivers what other tabs write there.
 *
 * @example
 * new SyncEngine(store, new LocalStorageConnector("my-app")).connect();
 */
export class LocalStorageConnector implements Connector {
	public delegate?: ConnectorDelegate;
	private readonly storage: LocalStorage;

	constructor(name = "goodstate-default") {
		this.storage = new LocalStorage(name);
		this.storage.delegate = {
			localStorageDidChange: (root, entry) => this.delegate?.connectorDidReceive({ [root]: entry }),
			localStorageDidFail: (error) => this.delegate?.connectorDidFail(error),
		};
	}

	/** Listens to other tabs until `signal` aborts and hands every saved root to `connectorDidReceive` in one batch. */
	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		this.storage.listen(signal);

		const entries: Record<string, unknown> = {};

		for (const root of roots) {
			const entry = this.storage.get(root);

			if (entry !== undefined) entries[root] = entry;
		}

		this.delegate?.connectorDidReceive(entries);
	}

	/** Writes each entry as JSON under its own key. */
	public async send(entries: Entries): Promise<void> {
		for (const key in entries) {
			const entry = entries[key];

			this.storage.set(key, entry);
		}
	}

	public close(): void {}
}
