import type { RedisClient, RedisSubscription, RedisSubscriptionEvents } from "../src/redis-client";

type Listeners = { [T in keyof RedisSubscriptionEvents]: Set<(event: RedisSubscriptionEvents[T]) => void> };

/** One subscription of {@link MemoryRedis}, confirmed on the next microtask. */
class MemorySubscription implements RedisSubscription {
	private readonly listeners: Listeners = { subscribe: new Set(), message: new Set(), error: new Set() };
	private readonly onUnsubscribe: () => void;

	constructor(onUnsubscribe: () => void) {
		this.onUnsubscribe = onUnsubscribe;
	}

	public on<T extends keyof RedisSubscriptionEvents>(
		type: T,
		listener: (event: RedisSubscriptionEvents[T]) => void,
	): void {
		this.listeners[type].add(listener);
	}

	public async unsubscribe(): Promise<void> {
		this.onUnsubscribe();
	}

	/** Hands `event` to every listener of `type`, as if Redis sent it. */
	public emit<T extends keyof RedisSubscriptionEvents>(type: T, event: RedisSubscriptionEvents[T]): void {
		for (const listener of this.listeners[type]) listener(event);
	}
}

/**
 * In-memory Redis for tests that stores hashes and delivers pub/sub messages, one microtask per call.
 *
 * @example
 * import { RedisConnector } from "@goodstate/redis-connector";
 * import { MemoryRedis } from "@goodstate/redis-connector/tests/memory-redis";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * const redis = new MemoryRedis();
 * const sync = new SyncEngine(store, new RedisConnector(redis, "board"));
 *
 * sync.connect();
 * await sync.ready();
 * await sync.flush();
 *
 * redis.writes.includes("todos"); // true
 */
export class MemoryRedis implements RedisClient {
	/** Field names in the order writes reached Redis. */
	public readonly writes: string[] = [];
	/** Error that makes the next subscriptions fail to start while it is set. */
	public subscribeError?: Error;
	private readonly hashes = new Map<string, Map<string, string>>();
	private readonly channels = new Map<string, Set<MemorySubscription>>();

	public async hset(key: string, values: Record<string, string>): Promise<unknown> {
		await Promise.resolve();

		const hash = this.hash(key);

		for (const [field, value] of Object.entries(values)) {
			this.writes.push(field);
			hash.set(field, value);
		}

		return Object.keys(values).length;
	}

	public async hgetall(key: string): Promise<unknown> {
		await Promise.resolve();

		return [...this.hash(key)].flat();
	}

	public async publish(channel: string, message: string): Promise<unknown> {
		await Promise.resolve();

		return this.deliver(channel, message);
	}

	public subscribe(channel: string): MemorySubscription {
		const subscriptions = this.channels.get(channel) ?? new Set();
		const subscription = new MemorySubscription(() => subscriptions.delete(subscription));
		const error = this.subscribeError;

		this.channels.set(channel, subscriptions);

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
	 * Hands `message` to every subscriber of `channel` as it is, and returns how many received it.
	 *
	 * @example
	 * redis.deliver("board", JSON.stringify(other.encode().data)); // as another instance would publish it
	 */
	public deliver(channel: string, message: unknown): number {
		const subscriptions = [...(this.channels.get(channel) ?? [])];

		for (const subscription of subscriptions) subscription.emit("message", { message });

		return subscriptions.length;
	}

	/**
	 * Fails every subscription of `channel` with `error`, as a broken connection would.
	 *
	 * @example
	 * redis.fail("board", new Error("The stream broke.")); // engines on "board" disconnect
	 */
	public fail(channel: string, error: Error): void {
		for (const subscription of this.channels.get(channel) ?? []) subscription.emit("error", error);
	}

	/**
	 * Counts the confirmed subscriptions of `channel` that haven't unsubscribed.
	 *
	 * @example
	 * sync.dispose();
	 * redis.subscribers("board"); // 0
	 */
	public subscribers(channel: string): number {
		return this.channels.get(channel)?.size ?? 0;
	}

	/**
	 * Returns the string stored in `field` of the hash `key`, or `undefined` when there is none.
	 *
	 * @example
	 * redis.set("board", "language", '"cs"');
	 * redis.get("board", "language"); // '"cs"'
	 */
	public get(key: string, field: string): string | undefined {
		return this.hash(key).get(field);
	}

	/**
	 * Stores `value` in `field` of the hash `key` at once and without recording it in `writes`, to seed a test.
	 *
	 * @example
	 * redis.set("board", "todos", JSON.stringify(saved));
	 * sync.connect(); // loads the saved todos
	 */
	public set(key: string, field: string, value: string): void {
		this.hash(key).set(field, value);
	}

	/** Returns the hash under `key`, creating it when missing. */
	private hash(key: string): Map<string, string> {
		const hash = this.hashes.get(key) ?? new Map<string, string>();

		this.hashes.set(key, hash);

		return hash;
	}
}
