/**
 * Storage operations required from a Durable Object's `ctx.storage`.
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
	/** Omits missing keys from the result. */
	get(keys: string[]): Promise<Map<string, unknown>>;
	/** Writes all entries atomically. */
	put(entries: Record<string, unknown>): Promise<void>;
}
