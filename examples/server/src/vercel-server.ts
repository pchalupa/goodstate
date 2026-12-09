import { RedisConnector, type RedisClient } from "@goodstate/redis-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { schema } from "example-schema";
import type { Hono } from "hono";

import { createServer } from "./server.js";
import { logger } from "./services/logger.js";

/** Milliseconds a stream stays open, a little below the function's `maxDuration` of 60 seconds. */
const MAX_STREAM_DURATION = 55_000;

/** Serves a store that is persisted in the Redis hash `namespace` and shared with other instances on the channel `namespace`. */
export function createVercelServer(redis: RedisClient, namespace: string): Hono {
	const store = new Store(schema);
	const sync = new SyncEngine(store, new RedisConnector(redis, namespace));

	sync.onError((error) => logger.error({ err: error }, "Redis sync failed"));

	return createServer(store, {
		maxStreamDuration: MAX_STREAM_DURATION,
		ready: () => {
			sync.connect();
			sync.retry();

			return sync.ready();
		},
	});
}
