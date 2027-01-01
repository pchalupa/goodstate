import type { Entries, Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";

import { Redis } from "./redis";
import type { RedisClient } from "./redis-client";

export type { RedisClient, RedisSubscription, RedisSubscriptionEvents } from "./redis-client";

/**
 * Stores roots in one Redis hash and publishes writes on the same-named channel.
 *
 * @example
 * import { RedisConnector } from "@goodstate/redis-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * const sync = new SyncEngine(store, new RedisConnector(client, "board"));
 *
 * sync.onError((error) => console.error(error));
 * sync.connect();
 * await sync.ready();
 */
export class RedisConnector implements Connector {
	/** Set by the `SyncEngine` that owns this connector. */
	public delegate?: ConnectorDelegate;

	readonly #redis: Redis;

	/**
	 * Uses `key` for both the hash and the channel.
	 *
	 * @param client With Upstash, set `automaticDeserialization: false`.
	 * @param key Use the same key on every replica of this store.
	 */
	constructor(client: RedisClient, key: string) {
		this.#redis = new Redis(client, key);
		this.#redis.delegate = {
			redisDidReceive: (entries) => this.#receive(entries),
			redisDidFailToRead: (error) => this.delegate?.connectorDidFail(error),
			redisDidDisconnect: (error) => {
				this.delegate?.connectorDidFail(error);
				this.delegate?.connectorDidClose();
			},
		};
	}

	/** Subscribes before loading the hash so concurrent writes reach the engine. */
	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		await this.#redis.subscribe(signal);

		const entries = await this.#redis.get(roots);

		if (!signal.aborted) this.delegate?.connectorDidReceive(entries);
	}

	/** Writes one `HSET` per nonempty batch before publishing it. */
	public async send(entries: Entries): Promise<void> {
		if (Object.keys(entries).length) {
			await this.#redis.set(entries);
			await this.#redis.publish(entries);
		}
	}

	/** Reports unsubscribe failures through `connectorDidFail`. */
	public close(): void {
		void this.#redis.close().catch((error: unknown) => this.delegate?.connectorDidFail(error));
	}

	#receive(entries: Record<string, unknown>): void {
		this.delegate?.connectorDidReceive(entries);
	}
}
