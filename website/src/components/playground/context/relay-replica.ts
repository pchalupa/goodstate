import { Backup } from "@goodstate/backup";
import { LocalStorageConnector } from "@goodstate/local-storage-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";

import { schema } from "./schema";
import seed from "./seed.json?raw";

/** The store replicas sync through, seeded from `seed.json` and saved to `localStorage`. */
export class RelayReplica {
	private readonly storageName = "goodstate-playground";
	public readonly store = new Store(schema);
	public readonly storage = new SyncEngine(this.store, new LocalStorageConnector(this.storageName));

	constructor() {
		Backup.import(this.store, seed);
	}

	/** Removes what the relay saved to `localStorage`. */
	public clearStorage(): void {
		for (const name of Object.keys(schema.properties)) localStorage.removeItem(`${this.storageName}:${name}`);
	}
}
