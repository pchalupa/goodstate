# @goodstate/local-storage-connector

Connector that persists a store to [`localStorage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) through a sync engine and shares it between tabs.

## Installation

```sh
npm install @goodstate/local-storage-connector @goodstate/sync-engine @goodstate/store
```

## Usage

Pass a `LocalStorageConnector` to a `SyncEngine` from [`@goodstate/sync-engine`](https://github.com/pchalupa/goodstate/tree/main/packages/sync-engine). The engine starts idle, so add listeners, then call `connect()`. It loads saved state into the store when it connects and saves every change after that. Other tabs on the same origin that use the same name merge each change through the [`storage` event](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event).

```ts
import { LocalStorageConnector } from "@goodstate/local-storage-connector";
import { SyncEngine } from "@goodstate/sync-engine";

const sync = new SyncEngine(store, new LocalStorageConnector("todos"));

sync.onError((error) => console.error(error));
sync.connect();
```

The name defaults to `goodstate-default`. Each top-level property of the schema is saved as JSON under its own key, `<name>:<property>`. With the connector above, a `language` property is saved under `todos:language`.

`localStorage` holds about 5 MiB per origin, and every read and write blocks the main thread. Use this connector for small state, such as settings or drafts. For anything that grows, use [`@goodstate/indexdb-connector`](https://github.com/pchalupa/goodstate/tree/main/packages/indexdb-connector) with [`@goodstate/broadcast-connector`](https://github.com/pchalupa/goodstate/tree/main/packages/broadcast-connector) instead. A write over the quota is reported to `onError`, and the engine stays connected.

If a saved property isn't valid JSON, the engine reports the `SyntaxError` to `onError` and moves to `"disconnected"` without writing anything, so the saved state stays as it is. A saved property that is valid JSON but can't be decoded is reported to `onError` too, but the engine still connects and overwrites the saved state with its own. A value another tab writes that isn't JSON or can't be decoded is reported to `onError`, and the engine stays connected.

The engine keeps syncing when another tab removes its keys or clears `localStorage`. The store keeps its state and writes each property back on its next change. To erase saved state for good, call `dispose()` in every tab before clearing it.
