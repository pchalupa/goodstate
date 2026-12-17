import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { Replica } from "@goodstate/sync-engine/replica";

import { type Checklist, checklistSchema } from "./checklist-schema";
import { LinkConnector } from "./link-connector";

/** A replica in the playground: its store and the engine that links it to the relay. */
export class PlaygroundReplica {
	public readonly name: string;
	public readonly store: Checklist = new Store(checklistSchema);
	public readonly engine: SyncEngine<LinkConnector>;

	constructor(name: string, relay: Replica, latency: number) {
		this.name = name;
		this.engine = new SyncEngine(this.store, new LinkConnector(relay, latency));
	}

	public get online(): boolean {
		return this.engine.connector.online;
	}
}
