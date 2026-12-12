/** The part of a Durable Object's `ctx.storage` the connector uses. */
export interface DurableObjectStorage {
	get(keys: string[]): Promise<Map<string, unknown>>;
	put(entries: Record<string, unknown>): Promise<void>;
}
