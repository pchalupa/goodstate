# @goodstate/broadcast-connector

Connector that shares a store between browsing contexts over a [broadcast channel](https://developer.mozilla.org/en-US/docs/Web/API/BroadcastChannel) through a sync engine.

## Installation

```sh
npm install @goodstate/broadcast-connector @goodstate/sync-engine @goodstate/store
```

## Usage

Pass a `BroadcastConnector` to a `SyncEngine` from [`@goodstate/sync-engine`](https://github.com/pchalupa/goodstate/tree/main/packages/sync-engine). The engine starts idle, so add listeners, then call `connect()`. Tabs, windows, and workers on the same origin that use the same channel name keep their stores in sync.

```ts
import { BroadcastConnector } from "@goodstate/broadcast-connector";
import { SyncEngine } from "@goodstate/sync-engine";

const sync = new SyncEngine(store, new BroadcastConnector("todos"));

sync.onError((error) => console.error(error));
sync.connect();
```

The channel name defaults to `goodstate-default`. A channel holds no state, so connecting loads nothing. The engine posts its full state when it connects and then one message per change, and the other contexts merge each message as one change. Messages that aren't entries messages are ignored, and entries that can't be decoded are reported to `onError`.
