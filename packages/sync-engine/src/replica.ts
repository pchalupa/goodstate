import type { Unsubscribe } from "@goodstate/observable/observable";

import type { Entries } from "./connector";

/**
 * State a `SyncEngine` keeps in sync, such as a `Store` from `@goodstate/store`.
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
	/** Schema whose property names are the roots the engine syncs, the only part of it the engine reads. */
	readonly schema: { readonly properties: Readonly<Record<string, unknown>> };

	/** Returns the encoded entries of `roots` in `data`, which the engine asks for when it sends a batch. */
	encode(roots: readonly string[]): { data: Entries };
	/** Merges received entries, keyed by root name, in one change; the engine passes only the roots `schema` declares. */
	merge(entries: Entries): void;
	/** Calls `listener` with the names of the roots each change touched, which the engine pushes. */
	onChange(listener: (roots: readonly string[]) => void): Unsubscribe;
}
