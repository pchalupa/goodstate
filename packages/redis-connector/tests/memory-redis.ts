import type { RedisClient, RedisSubscription, RedisSubscriptionEvents } from "../src/redis-client";

type Listeners = { [T in keyof RedisSubscriptionEvents]: Set<(event: RedisSubscriptionEvents[T]) => void> };

class MemorySubscription implements RedisSubscription {
	readonly #listeners: Listeners = { subscribe: new Set(), message: new Set(), error: new Set() };
	readonly #onUnsubscribe: () => void;

	constructor(onUnsubscribe: () => void) {
		this.#onUnsubscribe = onUnsubscribe;
	}

	public on<T extends keyof RedisSubscriptionEvents>(
		type: T,
		listener: (event: RedisSubscriptionEvents[T]) => void,
	): void {
		this.#listeners[type].add(listener);
	}

	public async unsubscribe(): Promise<void> {
		this.#onUnsubscribe();
	}

	public emit<T extends keyof RedisSubscriptionEvents>(type: T, event: RedisSubscriptionEvents[T]): void {
		for (const listener of this.#listeners[type]) listener(event);
	}
}

/**
 * In-memory Redis test client with asynchronous hash writes and channel delivery.
 *
 * @example
 * import { MemoryRedis } from "@goodstate/redis-connector/tests/memory-redis";
 *
 * const redis = new MemoryRedis();
 * await redis.hset("board", { language: '"cs"' });
 * redis.writes; // ["language"]
 * redis.get("board", "language"); // '"cs"'
 */
export class MemoryRedis implements RedisClient {
	/** Field names in write order. */
	public readonly writes: string[] = [];
	/** Rejects new subscriptions while set. */
	public subscribeError?: Error;

	readonly #hashes = new Map<string, Map<string, string>>();
	readonly #channels = new Map<string, Set<MemorySubscription>>();

	public async hset(key: string, values: Record<string, string>): Promise<unknown> {
		await Promise.resolve();

		const hash = this.#hash(key);

		for (const [field, value] of Object.entries(values)) {
			this.writes.push(field);
			hash.set(field, value);
		}

		return Object.keys(values).length;
	}

	public async hgetall(key: string): Promise<unknown> {
		await Promise.resolve();

		return [...this.#hash(key)].flat();
	}

	public async publish(channel: string, message: string): Promise<unknown> {
		await Promise.resolve();

		return this.deliver(channel, message);
	}

	public subscribe(channel: string): MemorySubscription {
		const subscriptions = this.#channels.get(channel) ?? new Set();
		const subscription = new MemorySubscription(() => subscriptions.delete(subscription));
		const error = this.subscribeError;

		this.#channels.set(channel, subscriptions);

		queueMicrotask(() => {
			if (error) {
				subscription.emit("error", error);
			} else {
				subscriptions.add(subscription);
				subscription.emit("subscribe", subscriptions.size);
			}
		});

		return subscription;
	}

	/**
	 * Delivers a raw payload and returns the subscriber count.
	 *
	 * @example
	 * redis.deliver("board", JSON.stringify(other.encode().data)); // as another instance would publish it
	 */
	public deliver(channel: string, message: unknown): number {
		const subscriptions = [...(this.#channels.get(channel) ?? [])];

		for (const subscription of subscriptions) subscription.emit("message", { message });

		return subscriptions.length;
	}

	/**
	 * Simulates a broken connection for all subscribers on the channel.
	 *
	 * @example
	 * redis.fail("board", new Error("The stream broke.")); // engines on "board" disconnect
	 */
	public fail(channel: string, error: Error): void {
		for (const subscription of this.#channels.get(channel) ?? []) subscription.emit("error", error);
	}

	/**
	 * Counts active, confirmed subscriptions.
	 *
	 * @example
	 * const subscription = redis.subscribe("board");
	 * await new Promise<void>((resolve) => subscription.on("subscribe", () => resolve()));
	 * redis.subscribers("board"); // 1
	 * await subscription.unsubscribe();
	 * redis.subscribers("board"); // 0
	 */
	public subscribers(channel: string): number {
		return this.#channels.get(channel)?.size ?? 0;
	}

	/**
	 * Returns the raw string or `undefined` for a missing field.
	 *
	 * @example
	 * redis.set("board", "language", '"cs"');
	 * redis.get("board", "language"); // '"cs"'
	 */
	public get(key: string, field: string): string | undefined {
		return this.#hash(key).get(field);
	}

	/**
	 * Seeds a field immediately without recording a write.
	 *
	 * @example
	 * redis.set("board", "language", '"cs"');
	 * redis.writes; // []
	 */
	public set(key: string, field: string, value: string): void {
		this.#hash(key).set(field, value);
	}

	#hash(key: string): Map<string, string> {
		const hash = this.#hashes.get(key) ?? new Map<string, string>();

		this.#hashes.set(key, hash);

		return hash;
	}
}
