import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";

import type { LinkConnector } from "./link-connector";
import { schema } from "./schema";

/** A replica in the playground: its store and the engine that links it to the relay. */
export class PlaygroundReplica {
	public readonly name: string;
	public readonly store = new Store(schema);
	public readonly engine: SyncEngine<LinkConnector>;

	constructor(name: string, connector: LinkConnector) {
		this.name = name;
		this.engine = new SyncEngine(this.store, connector);
	}

	public get online(): boolean {
		return this.engine.connector.online;
	}
}
