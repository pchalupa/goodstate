/**
 * The part of a Durable Object's `ctx.storage` the connector uses.
 *
 * @example
 * import { DurableObjectConnector, type DurableObjectStorage } from "@goodstate/durable-object-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * const persist = (storage: DurableObjectStorage) => new SyncEngine(store, new DurableObjectConnector(storage));
 *
 * persist(ctx.storage).connect();
 */
export interface DurableObjectStorage {
	/** Reads the values stored under `keys`, leaving out the keys with nothing stored. */
	get(keys: string[]): Promise<Map<string, unknown>>;
	/** Writes every entry under its own key in one atomic call. */
	put(entries: Record<string, unknown>): Promise<void>;
}
