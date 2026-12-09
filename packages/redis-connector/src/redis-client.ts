/** Events a `RedisSubscription` emits, keyed by type. */
export interface RedisSubscriptionEvents {
	subscribe: number;
	message: { message: unknown };
	error: Error;
}

/** One channel subscription. */
export interface RedisSubscription {
	on<T extends keyof RedisSubscriptionEvents>(type: T, listener: (event: RedisSubscriptionEvents[T]) => void): void;
	unsubscribe(): Promise<void>;
}

/** A Redis client that reads and writes hashes and publishes and subscribes. */
export interface RedisClient {
	/** Replies the hash as a flat `[field, value, ...]` array. */
	hgetall(key: string): Promise<unknown>;
	hset(key: string, values: Record<string, string>): Promise<unknown>;
	publish(channel: string, message: string): Promise<unknown>;
	subscribe(channel: string): RedisSubscription;
}
