/**
 * Events a {@link RedisSubscription} emits, keyed by type.
 *
 * @example
 * import type { RedisSubscriptionEvents } from "@goodstate/redis-connector";
 *
 * const logError = (error: RedisSubscriptionEvents["error"]) => console.error(error.message);
 *
 * client.subscribe("board").on("error", logError);
 */
export interface RedisSubscriptionEvents {
	/** Confirmation that the subscription started, with a count of subscriptions the connector doesn't read. */
	subscribe: number;
	/** Message published on the channel, as a JSON string or already parsed when the client deserializes it. */
	message: { message: unknown };
	/** Failure of the subscription, before or after Redis confirmed it. */
	error: Error;
}

/**
 * One channel subscription.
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
	/** Adds `listener` for every event of `type`. */
	on<T extends keyof RedisSubscriptionEvents>(type: T, listener: (event: RedisSubscriptionEvents[T]) => void): void;
	/** Leaves the channel, after which no more messages arrive. */
	unsubscribe(): Promise<void>;
}

/**
 * A Redis client that reads and writes hashes and publishes and subscribes.
 *
 * @example
 * import { type RedisClient, RedisConnector } from "@goodstate/redis-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * const persist = (client: RedisClient) => new SyncEngine(store, new RedisConnector(client, "board"));
 */
export interface RedisClient {
	/** Replies the hash as a flat `[field, value, ...]` array of strings, or `null` when it doesn't exist. */
	hgetall(key: string): Promise<unknown>;
	/** Sets the given fields of the hash and keeps its other fields. */
	hset(key: string, values: Record<string, string>): Promise<unknown>;
	/** Sends `message` to every subscriber of `channel`. */
	publish(channel: string, message: string): Promise<unknown>;
	/** Starts a subscription to `channel`, which emits `subscribe` once Redis confirms it. */
	subscribe(channel: string): RedisSubscription;
}
