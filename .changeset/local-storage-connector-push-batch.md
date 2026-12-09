---
"@goodstate/local-storage-connector": major
---

`LocalStorageSync` is replaced by the new `LocalStorageConnector`, which you pass to a `SyncEngine` from `@goodstate/sync-engine`, so `localStorage` persistence runs on the same engine as every other kind of sync. Install `@goodstate/sync-engine` next to this package.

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
