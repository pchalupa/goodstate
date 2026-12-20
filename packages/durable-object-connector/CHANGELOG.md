# @goodstate/durable-object-connector

## 13.2.0

### Patch Changes

- Updated dependencies [0ad428f]
  - @goodstate/sync-engine@13.2.0

## 13.1.0

### Patch Changes

- @goodstate/sync-engine@13.1.0

## 13.0.0

### Patch Changes

- Updated dependencies [13c1741]
  - @goodstate/sync-engine@13.0.0

## 12.0.0

### Patch Changes

- b85b326: Every package now declares `"sideEffects": false`, so bundlers such as webpack can drop the modules you don't import.
- Updated dependencies [b85b326]
  - @goodstate/sync-engine@12.0.0

## 11.1.1

### Patch Changes

- @goodstate/sync-engine@11.1.1

## 11.1.0

### Minor Changes

- 096b8da: Adds `@goodstate/durable-object-connector`, whose `DurableObjectConnector` persists a store in a [Cloudflare Durable Object](https://developers.cloudflare.com/durable-objects/)'s storage through a `SyncEngine`.

  ```ts
  import { DurableObjectConnector } from "@goodstate/durable-object-connector";
  import { SyncEngine } from "@goodstate/sync-engine";

  const sync = new SyncEngine(store, new DurableObjectConnector(ctx.storage));

  sync.onError((error) => console.error(error));
  sync.connect();
  await sync.ready();
  ```

  It loads the stored state when it connects and writes every change after that, with each top-level property of the schema under its own key. `MemoryStorage` on `@goodstate/durable-object-connector/tests/memory-storage` stands in for the storage in tests.

### Patch Changes

- @goodstate/sync-engine@11.1.0
