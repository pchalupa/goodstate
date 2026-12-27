import type { Entries, Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";

import { Redis } from "./redis";
import type { RedisClient } from "./redis-client";

export type { RedisClient, RedisSubscription, RedisSubscriptionEvents } from "./redis-client";

/**
 * Connector that persists a replica in one Redis hash and shares every write with the other instances over a channel
 * of the same name.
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
	/** Receiver of this connector's reports, set by the `SyncEngine` that drives it. */
	public delegate?: ConnectorDelegate;
	private readonly redis: Redis;

	/**
	 * Creates a connector for the hash and the channel named `key`.
	 *
	 * @param client Client in the shape of `@upstash/redis`, which needs `automaticDeserialization: false`.
	 * @param key Name of the hash and the channel, shared by every instance that syncs the same store.
	 */
	constructor(client: RedisClient, key: string) {
		this.redis = new Redis(client, key);
		this.redis.delegate = {
			redisDidReceive: (entries) => this.receive(entries),
			redisDidFailToRead: (error) => this.delegate?.connectorDidFail(error),
			redisDidDisconnect: (error) => {
				this.delegate?.connectorDidFail(error);
				this.delegate?.connectorDidClose();
			},
		};
	}

	/** Subscribes before it reads, so no write published while the stored state loads is missed. */
	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		await this.redis.subscribe(signal);

		const entries = await this.redis.get(roots);

		if (!signal.aborted) this.delegate?.connectorDidReceive(entries);
	}

	/** Writes the provided roots in one `HSET` and publishes them to the other instances. */
	public async send(entries: Entries): Promise<void> {
		if (Object.keys(entries).length) {
			await this.redis.set(entries);
			await this.redis.publish(entries);
		}
	}

	/** Unsubscribes, and reports a failed unsubscribe to `connectorDidFail`. */
	public close(): void {
		void this.redis.close().catch((error: unknown) => this.delegate?.connectorDidFail(error));
	}

	/** Forwards published entries to the engine. */
	private receive(entries: Record<string, unknown>): void {
		this.delegate?.connectorDidReceive(entries);
	}
}
