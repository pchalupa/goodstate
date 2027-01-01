import type { Unsubscribe } from "@goodstate/observable/observable";

import type { Entries } from "./connector";

/**
 * State source and merge target for `SyncEngine`, typically a `Store`.
 *
 * @example
 * import { BroadcastConnector } from "@goodstate/broadcast-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 * import type { Replica } from "@goodstate/sync-engine/replica";
 *
 * const shareBetweenTabs = (replica: Replica) => new SyncEngine(replica, new BroadcastConnector("my-app"));
 *
 * shareBetweenTabs(store).connect();
 */
export interface Replica {
	/** Only the property names determine which roots sync. */
	readonly schema: { readonly properties: Readonly<Record<string, unknown>> };

	/** Encodes the requested roots for one outgoing batch. */
	encode(roots: readonly string[]): { data: Entries };
	/** Merges a batch of declared roots in one change. */
	merge(entries: Entries): void;
	/** Reports changed root names for the next push. */
	onChange(listener: (roots: readonly string[]) => void): Unsubscribe;
}
