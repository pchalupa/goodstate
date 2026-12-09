# @goodstate/indexdb-connector

Connector that persists a store to [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) through a sync engine.

## Installation

```sh
npm install @goodstate/indexdb-connector @goodstate/sync-engine @goodstate/store
```

## Usage

Pass an `IndexDbConnector` to a `SyncEngine` from [`@goodstate/sync-engine`](https://github.com/pchalupa/goodstate/tree/main/packages/sync-engine). The engine starts idle, so add listeners, then call `connect()`. It loads saved state into the store when it connects and saves every change after that.

```ts
import { IndexDbConnector } from "@goodstate/indexdb-connector";
import { SyncEngine } from "@goodstate/sync-engine";

const sync = new SyncEngine(store, new IndexDbConnector("todos"));

sync.onError((error) => console.error(error));
sync.connect();
```

The database name defaults to `goodstate-default`. Each top-level property of the schema gets its own object store, and its entry is saved under the property's name. When the schema gains a property, the connector adds its store through a version upgrade, so state saved by earlier versions loads as before.

The entries of one change are written in a single transaction, so a change that touches several properties is stored completely or not at all. A write that fails, such as one over the storage quota, is reported to `onError`, and the engine stays connected.

When another tab upgrades the database, the connector reopens it, loads the saved state again and the engine writes its full state back. When another tab deletes the database, the engine moves to `"disconnected"` and doesn't recreate it until `retry()`.

If the database can't be opened, the engine reports the error to `onError` and moves to `"disconnected"` without reading or writing anything. A saved entry that can't be decoded is reported to `onError` too, but the engine still connects and overwrites the saved state with its own.
