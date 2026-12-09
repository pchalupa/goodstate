---
"@goodstate/redis-connector": major
---

New package with `RedisConnector`, a connector for a `SyncEngine` from `@goodstate/sync-engine` that lets several server instances serve one store, such as serverless functions.

It persists the store in one Redis hash and writes each root with compare-and-set, merging what another instance stored first, so concurrent writes don't overwrite each other. After each write, it publishes the root on a pub/sub channel of the same name, and the other instances merge it without writing it again.

```ts
import { RedisConnector } from "@goodstate/redis-connector";
import { SyncEngine } from "@goodstate/sync-engine";
import { Redis } from "@upstash/redis";

const redis = Redis.fromEnv({ automaticDeserialization: false });
const sync = new SyncEngine(store, new RedisConnector(redis, "board"));

sync.connect();
await sync.ready();
```

It takes a client in the shape of `@upstash/redis`. `MemoryRedis` from `@goodstate/redis-connector/memory-redis` stands in for Redis in tests.
