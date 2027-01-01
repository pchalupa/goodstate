# @goodstate/indexdb-connector

Keep a browser store across reloads with [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API). Add [BroadcastChannel](https://github.com/pchalupa/goodstate/tree/main/packages/broadcast-connector) for live edits across tabs.

## Installation

```sh
npm install @goodstate/indexdb-connector @goodstate/sync-engine @goodstate/store
```

## Usage

Use the [store exported from `store.ts`](https://github.com/pchalupa/goodstate/tree/main/packages/store#usage). Choose a database name unique to your app on this origin.

```ts
import { IndexDbConnector } from "@goodstate/indexdb-connector";
import { SyncEngine } from "@goodstate/sync-engine";

import { store } from "./store";

const sync = new SyncEngine(store, new IndexDbConnector("todos"));

sync.onError((error) => console.error(error));
sync.connect();
await sync.ready();
```

Add a todo, await `sync.flush()` and reload. After `ready()`, the saved todo is in the store.

The database defaults to `goodstate-default`. Each top-level property has its own object store and key of the same name. Adding a property upgrades the database. Each batch commits in one transaction.

## Upgrades and failures

| Event                             | Engine behavior                                                        | What to do                                                                                    |
| --------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Another tab upgrades the database | Reopens, reloads and writes the merged state                           | Let the connector finish reopening                                                            |
| Another tab deletes the database  | Disconnects                                                            | Call `retry()` only if you want to recreate it                                                |
| Open or reopen fails              | Reports the error and disconnects                                      | Fix access, then call `retry()`                                                               |
| A write exceeds quota             | Reports the failure and stays connected                                | Free space, then call `flush()`                                                               |
| A saved entry cannot be decoded   | Reports the error, connects and overwrites saved data with local state | Keep a [backup](https://github.com/pchalupa/goodstate/tree/main/packages/backup) for recovery |
