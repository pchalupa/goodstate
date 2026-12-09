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

/** A Redis client that runs Lua scripts and publishes and subscribes, such as `@upstash/redis` created with `automaticDeserialization: false`. */
export interface RedisClient {
	eval(script: string, keys: string[], args: string[]): Promise<unknown>;
	publish(channel: string, message: string): Promise<unknown>;
	subscribe(channel: string): RedisSubscription;
}
