# @goodstate/redis-connector

## 16.0.0

### Patch Changes

- fceb0c2: Shortens API summaries in editor hovers so examples and usage constraints are easier to find.
- 3e9441d: The README now starts with installation steps and a usage example you can try in your project.
- Updated dependencies [3eaa37a]
- Updated dependencies [3eaa37a]
- Updated dependencies [af521bb]
- Updated dependencies [af521bb]
- Updated dependencies [fceb0c2]
- Updated dependencies [3e9441d]
- Updated dependencies [bfc80b5]
  - @goodstate/guards@16.0.0
  - @goodstate/sync-engine@16.0.0
  - @goodstate/observable@16.0.0

## 15.0.0

### Patch Changes

- @goodstate/guards@15.0.0
  - @goodstate/observable@15.0.0
  - @goodstate/sync-engine@15.0.0

## 14.0.0

### Major Changes

- 609b395: Private class members are now JavaScript `#private` fields, so internal state is no longer reachable through bracket access such as `store["root"]`, and it no longer shows up in `Object.keys` or spreads of class instances.

  If you wrap Goodstate instances in a Proxy-based reactivity library such as Vue's `reactive` or MobX's `observable`, their methods now throw a `TypeError`. Opt them out of proxying instead, for example with Vue's `markRaw(store)`.

### Patch Changes

- a58ae84: Rewrite the doc comments of every public export, so editor hovers explain what it does, which errors it throws and its defaults, and show an example that starts with its import.
- Updated dependencies [609b395]
- Updated dependencies [a58ae84]
  - @goodstate/observable@14.0.0
  - @goodstate/sync-engine@14.0.0
  - @goodstate/guards@14.0.0

## 13.2.0

### Patch Changes

- Updated dependencies [0ad428f]
  - @goodstate/sync-engine@13.2.0
  - @goodstate/guards@13.2.0
  - @goodstate/observable@13.2.0

## 13.1.0

### Patch Changes

- Updated dependencies [63db6d6]
  - @goodstate/guards@13.1.0
  - @goodstate/observable@13.1.0
  - @goodstate/sync-engine@13.1.0

## 13.0.0

### Minor Changes

- 13c1741: Add a static `is` guard to every error class, so `BackupMalformedError.is(error)` narrows a caught value without `instanceof`.

### Patch Changes

- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
  - @goodstate/guards@13.0.0
  - @goodstate/sync-engine@13.0.0
  - @goodstate/observable@13.0.0

## 12.0.0

### Patch Changes

- b85b326: Every package now declares `"sideEffects": false`, so bundlers such as webpack can drop the modules you don't import.
- Updated dependencies [b85b326]
- Updated dependencies [b85b326]
  - @goodstate/guards@12.0.0
  - @goodstate/observable@12.0.0
  - @goodstate/sync-engine@12.0.0

## 11.1.1

### Patch Changes

- @goodstate/guards@11.1.1
  - @goodstate/observable@11.1.1
  - @goodstate/sync-engine@11.1.1

## 11.1.0

### Patch Changes

- @goodstate/guards@11.1.0
  - @goodstate/observable@11.1.0
  - @goodstate/sync-engine@11.1.0

## 11.0.1

### Patch Changes

- @goodstate/guards@11.0.1
  - @goodstate/observable@11.0.1
  - @goodstate/sync-engine@11.0.1

## 11.0.0

### Patch Changes

- @goodstate/sync-engine@11.0.0
  - @goodstate/guards@11.0.0
  - @goodstate/observable@11.0.0

## 10.0.1

### Patch Changes

- @goodstate/guards@10.0.1
  - @goodstate/observable@10.0.1
  - @goodstate/sync-engine@10.0.1

## 10.0.0

### Major Changes

- ace5eea: New package with `RedisConnector`, a connector for a `SyncEngine` from `@goodstate/sync-engine` that lets several server instances serve one store, such as serverless functions.

  It persists the store in one Redis hash and publishes every write on a pub/sub channel of the same name. Other instances merge each write and may write and publish their resulting entries in response. The engine sends one batch at a time, so each instance's writes reach Redis in order. When two instances write one root at once, the later write replaces the earlier one in Redis, and the overwritten instance writes the merged root back once it receives the other write.

  ```ts
  import { RedisConnector } from "@goodstate/redis-connector";
  import { SyncEngine } from "@goodstate/sync-engine";
  import { Redis } from "@upstash/redis";

  const redis = Redis.fromEnv({ automaticDeserialization: false });
  const sync = new SyncEngine(store, new RedisConnector(redis, "board"));

  sync.connect();
  await sync.ready();
  ```

  It takes a client in the shape of `@upstash/redis`. Errors it raises extend `RedisConnectorError`: `RedisReplyError` for a stored hash it can't read and `RedisMessageError` for a published message it can't read. `MemoryRedis` from `@goodstate/redis-connector/tests/memory-redis` stands in for Redis in tests.

### Patch Changes

- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
  - @goodstate/sync-engine@10.0.0
  - @goodstate/guards@10.0.0
  - @goodstate/observable@10.0.0
