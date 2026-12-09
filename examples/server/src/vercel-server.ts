import { RedisConnector, type RedisClient } from "@goodstate/redis-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { schema } from "example-schema";
import type { Hono } from "hono";

import { createServer } from "./server.js";
import { logger } from "./services/logger.js";

/** Milliseconds a stream stays open, a little below the function's `maxDuration` of 60 seconds. */
const MAX_STREAM_DURATION = 55_000;

/** Milliseconds after which a request reconnects the engine, because Upstash's subscriber can stop delivering silently. */
const MAX_CONNECTION_AGE = 60_000;

/** Serves a store that is persisted in the Redis hash `namespace` and shared with other instances on the channel `namespace`. */
export function createVercelServer(redis: RedisClient, namespace: string): Hono {
	const store = new Store(schema);
	const sync = new SyncEngine(store, new RedisConnector(redis, namespace));

	let connectedAt = 0;

	sync.onError((error) => logger.error({ err: error }, "Redis sync failed"));
	sync.onStateChange((state) => {
		if (state === "connected") connectedAt = Date.now();
	});

	return createServer(store, {
		maxStreamDuration: MAX_STREAM_DURATION,
		flush: () => sync.flush(),
		ready: () => {
			if (sync.connected && Date.now() - connectedAt >= MAX_CONNECTION_AGE) sync.reconnect();

			sync.connect();
			sync.retry();

			return sync.ready();
		},
	});
}
