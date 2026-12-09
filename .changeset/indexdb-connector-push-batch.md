---
"@goodstate/indexdb-connector": major
---

`IndexDbSync` is replaced by the new `IndexDbConnector`, which you pass to a `SyncEngine` from `@goodstate/sync-engine`, so IndexedDB persistence runs on the same engine as every other kind of sync. Install `@goodstate/sync-engine` next to this package.

```ts
// Before
import { IndexDbSync } from "@goodstate/indexdb-sync";

const sync = new IndexDbSync(store, "my-app");

// After
import { IndexDbConnector } from "@goodstate/indexdb-connector";
import { SyncEngine } from "@goodstate/sync-engine";

const sync = new SyncEngine(store, new IndexDbConnector("my-app"));
```

The engine starts idle, as before, so call `connect()` after adding listeners. It keeps `connect()`, `retry()`, `dispose()`, `ready()`, `onStateChange()` and `onError()`. The database name still defaults to `goodstate-default`, and the database layout doesn't change, so state saved by earlier versions loads as before.

The entries of one change are written in a single IndexedDB transaction, so a change that touches several properties is stored completely or not at all. A write is no longer cancelled when a newer write to the same properties starts before it commits, so `onError` no longer reports it. Both writes commit in order and the newer one wins. The saved state is read in one transaction too. When another tab upgrades the database, the engine stays `"connected"` while the connector reopens it, instead of passing through `"connecting"`, and writes made meanwhile wait for the reopen. A saved entry that can't be decoded is now reported to `onError` while the engine still connects and writes its state over it, where `IndexDbSync` moved to `"disconnected"`.

Writing while the database is closed rejects with `IndexDbUninitializedError` instead of a `TypeError`. Import it from `@goodstate/indexdb-connector/errors/index-db-uninitialized-error`; every error of this package extends `IndexDbConnectorError` from `@goodstate/indexdb-connector/errors/index-db-connector-error`.
