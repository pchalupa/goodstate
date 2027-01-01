# @goodstate/broadcast-connector

Share live edits across tabs, windows and workers on the same origin. A [broadcast channel](https://developer.mozilla.org/en-US/docs/Web/API/BroadcastChannel) has no history. New tabs receive only future messages.

## Installation

```sh
npm install @goodstate/broadcast-connector @goodstate/sync-engine @goodstate/store
```

## Usage

Use the [store exported from `store.ts`](https://github.com/pchalupa/goodstate/tree/main/packages/store#usage). Give every tab the same channel name.

```ts
import { BroadcastConnector } from "@goodstate/broadcast-connector";
import { SyncEngine } from "@goodstate/sync-engine";

import { store } from "./store";

const sync = new SyncEngine(store, new BroadcastConnector("todos"));

sync.onError((error) => console.error(error));
sync.connect();
```

Open two tabs and edit one. The other receives the change. Add [IndexedDB](https://github.com/pchalupa/goodstate/tree/main/packages/indexdb-connector) to load saved state on startup.

- The channel name defaults to `goodstate-default`.
- The engine broadcasts its full state on connection, then one message per batch. Other tabs merge each batch as one change.
- The connector ignores unrelated messages. Decode errors go to `onError`.
