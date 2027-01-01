# @goodstate/local-storage-connector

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
  - @goodstate/observable@16.0.0

## 15.0.0

### Patch Changes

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

## 13.2.0

### Patch Changes

- Updated dependencies [0ad428f]
  - @goodstate/sync-engine@13.2.0
  - @goodstate/observable@13.2.0

## 13.1.0

### Patch Changes

- @goodstate/observable@13.1.0
  - @goodstate/sync-engine@13.1.0

## 13.0.0

### Patch Changes

- Updated dependencies [13c1741]
  - @goodstate/sync-engine@13.0.0
  - @goodstate/observable@13.0.0

## 12.0.0

### Patch Changes

- b85b326: Every package now declares `"sideEffects": false`, so bundlers such as webpack can drop the modules you don't import.
- Updated dependencies [b85b326]
  - @goodstate/observable@12.0.0
  - @goodstate/sync-engine@12.0.0

## 11.1.1

### Patch Changes

- @goodstate/observable@11.1.1
  - @goodstate/sync-engine@11.1.1

## 11.1.0

### Patch Changes

- @goodstate/observable@11.1.0
  - @goodstate/sync-engine@11.1.0

## 11.0.1

### Patch Changes

- @goodstate/observable@11.0.1
  - @goodstate/sync-engine@11.0.1

## 11.0.0

### Patch Changes

- @goodstate/sync-engine@11.0.0
  - @goodstate/observable@11.0.0

## 10.0.1

### Patch Changes

- @goodstate/observable@10.0.1
  - @goodstate/sync-engine@10.0.1

## 10.0.0

### Major Changes

- ace5eea: `LocalStorageSync` is replaced by the new `LocalStorageConnector`, which you pass to a `SyncEngine` from `@goodstate/sync-engine`, so `localStorage` persistence runs on the same engine as every other kind of sync. Install `@goodstate/sync-engine` next to this package.

  ```ts
  // Before
  import { LocalStorageSync } from "@goodstate/local-storage-sync";

  const sync = new LocalStorageSync(store, "my-app");

  // After
  import { LocalStorageConnector } from "@goodstate/local-storage-connector";
  import { SyncEngine } from "@goodstate/sync-engine";

  const sync = new SyncEngine(store, new LocalStorageConnector("my-app"));
  ```

  The engine starts idle, as before, so call `connect()` after adding listeners. It keeps `connect()`, `retry()`, `dispose()`, `ready()`, `onStateChange()` and `onError()`. The name still defaults to `goodstate-default`, and each property is still saved as JSON under its own `<name>:<property>` key, so data saved by earlier versions loads as before.

  A saved property that isn't valid JSON still moves the engine to `"disconnected"` without writing anything. A saved property that is valid JSON but can't be decoded is now reported to `onError` while the engine still connects and writes its state over it, where `LocalStorageSync` moved to `"disconnected"`.

- ace5eea: The package is renamed from `-sync` to `-connector`, because it exports a connector that you pass to a `SyncEngine` from `@goodstate/sync-engine`, instead of syncing a store by itself.

  | Before                          | After                                |
  | ------------------------------- | ------------------------------------ |
  | `@goodstate/broadcast-sync`     | `@goodstate/broadcast-connector`     |
  | `@goodstate/indexdb-sync`       | `@goodstate/indexdb-connector`       |
  | `@goodstate/local-storage-sync` | `@goodstate/local-storage-connector` |
  | `@goodstate/sse-sync`           | `@goodstate/sse-connector`           |

  Replace the old package in your dependencies and update your imports. The exports and entry points don't change otherwise. The `-sync` packages get no further releases.

### Patch Changes

- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
  - @goodstate/sync-engine@10.0.0
  - @goodstate/observable@10.0.0

## 9.0.0

### Patch Changes

- @goodstate/sync-engine@9.0.0
  - @goodstate/observable@9.0.0

## 8.0.0

### Patch Changes

- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
  - @goodstate/observable@8.0.0
  - @goodstate/sync-engine@8.0.0

## 7.0.3

### Patch Changes

- f4d5b67: Shares its version number with the other `@goodstate/*` packages, so it jumps from 1.0.0 to the same version as `@goodstate/store`. Releases are now built and published by GitHub Actions with a provenance attestation, so npm shows which commit and workflow a version came from. Nothing in the API changed.
- @goodstate/observable@7.0.3
  - @goodstate/sync-engine@7.0.3

## 1.0.0

### Major Changes

- 9a6c108: Adds `LocalStorageSync`, a sync engine that persists a store to [`localStorage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) and shares it between tabs through the [`storage` event](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event).

  ```ts
  import { LocalStorageSync } from "@goodstate/local-storage-sync";

  const sync = new LocalStorageSync(store, "todos");

  sync.onError((error) => console.error(error));
  sync.connect();
  ```

  Each top-level property is saved as JSON under `<name>:<property>`, and `name` defaults to `goodstate-default`. On connect the engine loads every saved property and writes every property, then writes each one that changes. A write over the quota is reported to `onError` and the engine stays connected. Another tab removing a key or clearing `localStorage` doesn't stop the engine. It writes the property back on its next change.

  Use it for small state. For state that grows, use `@goodstate/indexdb-sync` with `@goodstate/broadcast-sync`.
