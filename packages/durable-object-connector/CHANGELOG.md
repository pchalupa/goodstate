# @goodstate/durable-object-connector

## 16.0.0

### Patch Changes

- fceb0c2: Shortens API summaries in editor hovers so examples and usage constraints are easier to find.
- 3e9441d: The README now starts with installation steps and a usage example you can try in your project.
- Updated dependencies [af521bb]
- Updated dependencies [af521bb]
- Updated dependencies [fceb0c2]
- Updated dependencies [3e9441d]
- Updated dependencies [bfc80b5]
  - @goodstate/sync-engine@16.0.0

## 15.0.0

### Patch Changes

- @goodstate/sync-engine@15.0.0

## 14.0.0

### Major Changes

- 609b395: Private class members are now JavaScript `#private` fields, so internal state is no longer reachable through bracket access such as `store["root"]`, and it no longer shows up in `Object.keys` or spreads of class instances.

  If you wrap Goodstate instances in a Proxy-based reactivity library such as Vue's `reactive` or MobX's `observable`, their methods now throw a `TypeError`. Opt them out of proxying instead, for example with Vue's `markRaw(store)`.

### Patch Changes

- a58ae84: Rewrite the doc comments of every public export, so editor hovers explain what it does, which errors it throws and its defaults, and show an example that starts with its import.
- Updated dependencies [609b395]
- Updated dependencies [a58ae84]
  - @goodstate/sync-engine@14.0.0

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
