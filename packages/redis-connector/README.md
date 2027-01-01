# @goodstate/redis-connector

Persist a store in [Redis](https://redis.io/docs/latest/) and share edits between server instances over [pub/sub](https://redis.io/docs/latest/develop/pubsub/).

## Installation

This Node.js example uses [Upstash](https://upstash.com/docs/redis/sdks/ts/overview). Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` on the server.

```sh
npm install @goodstate/redis-connector @goodstate/sync-engine @goodstate/store @upstash/redis
```

## Usage

Use the [store exported from `store.ts`](https://github.com/pchalupa/goodstate/tree/main/packages/store#usage). Create one engine per server instance. Disable automatic deserialization because the connector parses JSON.

```ts
import { RedisConnector } from "@goodstate/redis-connector";
import { SyncEngine } from "@goodstate/sync-engine";
import { Redis } from "@upstash/redis";

import { store } from "./store";

const redis = Redis.fromEnv({ automaticDeserialization: false });
const sync = new SyncEngine(store, new RedisConnector(redis, "board"));

sync.onError((error) => console.error(error));

function ensureConnected() {
	sync.connect();
	sync.retry();
	return sync.ready();
}

export async function readTodos() {
	await ensureConnected();
	return store.query((state) => state.todos);
}
```

Call `ensureConnected()` before each request. `connect()` starts an idle engine, `retry()` restarts a disconnected one and `ready()` waits for the initial state. After writes, await `sync.flush()` before acknowledging persistence.

## Sharing state

The Redis hash and channel share the name `board`. Each top-level property occupies one JSON field.

Each instance writes batches in order. Concurrent writes to the same field can overwrite each other in Redis. Subscribers merge incoming changes and write back the result. Reconnecting clients also send their full state.

For long-lived Upstash subscriptions, call `sync.reconnect()` periodically. A broken stream can stop delivering messages silently.

## Clients and errors

A compatible client provides `hgetall`, `hset`, `publish` and `subscribe`. The engine reports errors to `onError`.

| Error               | Check                                                     |
| ------------------- | --------------------------------------------------------- |
| `RedisReplyError`   | `hgetall` must return a flat array of strings or `null`.  |
| `RedisMessageError` | Published messages must contain a JSON object of entries. |

Both extend `RedisConnectorError`.

## Testing

Replace the Upstash client with `MemoryRedis`. Share one instance across engines to test pub/sub.

```ts
import { MemoryRedis } from "@goodstate/redis-connector/tests/memory-redis";

const redis = new MemoryRedis();
```
