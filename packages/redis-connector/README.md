# @goodstate/redis-connector

Connector that persists a store to [Redis](https://redis.io/docs/latest/) through a sync engine and shares every change between server instances over [pub/sub](https://redis.io/docs/latest/develop/pubsub/).

## Installation

```sh
npm install @goodstate/redis-connector @goodstate/sync-engine @goodstate/store
```

## Usage

Pass a `RedisConnector` to a `SyncEngine` from [`@goodstate/sync-engine`](https://github.com/pchalupa/goodstate/tree/main/packages/sync-engine). It loads the stored state when it connects, writes every change after that, and publishes each write to the other instances that use the same key.

```ts
import { RedisConnector } from "@goodstate/redis-connector";
import { SyncEngine } from "@goodstate/sync-engine";
import { Redis } from "@upstash/redis";

const redis = new Redis({ url, token, automaticDeserialization: false });
const sync = new SyncEngine(store, new RedisConnector(redis, "board"));

sync.onError((error) => console.error(error));

const ready = () => {
	sync.connect();
	sync.retry();

	return sync.ready();
};
```

Await `ready()` before each request. It connects the engine the first time, reconnects it after a failure, and waits until the stored state is loaded.

The store is kept in one [hash](https://redis.io/docs/latest/develop/data-types/hashes/) under the key, with each top-level property of the schema as a JSON field. The channel has the same name as the key.

The client needs `hgetall`, `hset`, `publish` and `subscribe` in the shape of [`@upstash/redis`](https://upstash.com/docs/redis/sdks/ts/overview). Create the Upstash client with `automaticDeserialization: false`, because the connector parses the JSON itself.

The sync engine sends one batch at a time, so each instance's writes reach Redis in the order it made them. Writes don't check what is stored, so when two instances write the same property at once, the later write wins in Redis. The overwritten instance receives the other change, merges it and writes the result back. If that instance is gone, clients repair Redis, because every sync engine sends its full state when it connects.

Errors extend `RedisConnectorError`. `RedisReplyError` reports a stored hash the connector can't read, and `RedisMessageError` a message it can't read. The engine passes both to `onError`.

Upstash's subscriber stops delivering messages without an error when its stream breaks. An instance that lives longer than a few requests should call `reconnect()` once its connection gets old, which subscribes again and reloads the stored state.

## Testing

`MemoryRedis` is an in-memory Redis for tests.

```ts
import { MemoryRedis } from "@goodstate/redis-connector/tests/memory-redis";

const sync = new SyncEngine(store, new RedisConnector(new MemoryRedis(), "board"));
```
