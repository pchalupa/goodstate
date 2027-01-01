# @goodstate/local-storage-connector

Save small settings or drafts in [`localStorage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) and share edits between tabs.

Reads and writes block the main thread. For growing data, use [IndexedDB](https://github.com/pchalupa/goodstate/tree/main/packages/indexdb-connector) with [BroadcastChannel](https://github.com/pchalupa/goodstate/tree/main/packages/broadcast-connector).

## Installation

```sh
npm install @goodstate/local-storage-connector @goodstate/sync-engine @goodstate/store
```

## Usage

Use the [store exported from `store.ts`](https://github.com/pchalupa/goodstate/tree/main/packages/store#usage). Use the same name in each tab on the same origin.

```ts
import { LocalStorageConnector } from "@goodstate/local-storage-connector";
import { SyncEngine } from "@goodstate/sync-engine";

import { store } from "./store";

const sync = new SyncEngine(store, new LocalStorageConnector("my-app"));

sync.onError((error) => console.error(error));
sync.connect();
await sync.ready();
```

The engine loads saved state on connection. Each root gets a JSON key, such as `my-app:todos` for the `todos` root. The prefix defaults to `goodstate-default`. Other tabs merge changes through the [storage event](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event).

## Clear saved data

Call `sync.dispose()` in **every tab** before removing the keys. Otherwise, each tab keeps its in-memory state and writes a removed key back the next time that root changes.

## Failures

Errors go to `onError`.

| Event                                           | Result                                                                 |
| ----------------------------------------------- | ---------------------------------------------------------------------- |
| Invalid JSON on startup                         | `SyntaxError`. The engine disconnects and leaves storage untouched.    |
| Valid JSON with an undecodable entry on startup | The engine connects and overwrites saved data with local state.        |
| Another tab writes invalid data                 | The engine stays connected.                                            |
| Write exceeds quota (about 5 MiB per origin)    | The engine stays connected. Free space before retrying with `flush()`. |
