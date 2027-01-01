/**
 * Events emitted by a Redis channel subscription.
 *
 * @example
 * import type { RedisSubscriptionEvents } from "@goodstate/redis-connector";
 *
 * const logError = (error: RedisSubscriptionEvents["error"]) => console.error(error.message);
 *
 * client.subscribe("board").on("error", logError);
 */
export interface RedisSubscriptionEvents {
	/** Active subscription count when Redis confirms the subscription. */
	subscribe: number;
	/** Published payload as JSON text or a deserialized value. */
	message: { message: unknown };
	/** Subscription failure before or after confirmation. */
	error: Error;
}

/**
 * Subscription to a single Redis channel.
 *
 * @example
 * import type { RedisSubscription } from "@goodstate/redis-connector";
 *
 * const subscription: RedisSubscription = client.subscribe("board");
 *
 * subscription.on("message", ({ message }) => console.log(message));
 * await subscription.unsubscribe();
 */
export interface RedisSubscription {
	/** Listens for every event of the selected type. */
	on<T extends keyof RedisSubscriptionEvents>(type: T, listener: (event: RedisSubscriptionEvents[T]) => void): void;
	/** Stops delivery on this channel. */
	unsubscribe(): Promise<void>;
}

/**
 * Hash and pub/sub operations required by `RedisConnector`.
 *
 * @example
 * import { type RedisClient, RedisConnector } from "@goodstate/redis-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * const persist = (client: RedisClient) => new SyncEngine(store, new RedisConnector(client, "board"));
 */
export interface RedisClient {
	/** Return a flat `[field, value, ...]` array of strings or `null` for a missing hash. */
	hgetall(key: string): Promise<unknown>;
	/** Update only the supplied fields. */
	hset(key: string, values: Record<string, string>): Promise<unknown>;
	/** Deliver the message to all channel subscribers. */
	publish(channel: string, message: string): Promise<unknown>;
	/** Emit `subscribe` when Redis confirms the subscription. */
	subscribe(channel: string): RedisSubscription;
}
