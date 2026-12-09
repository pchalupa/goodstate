---
"@goodstate/broadcast-connector": major
---

`BroadcastSync` is replaced by the new `BroadcastConnector`, which you pass to a `SyncEngine` from `@goodstate/sync-engine`, so sharing a store between tabs runs on the same engine as every other kind of sync. Install `@goodstate/sync-engine` next to this package.

```ts
// Before
import { BroadcastSync } from "@goodstate/broadcast-sync";

const sync = new BroadcastSync(store, "my-app");

// After
import { BroadcastConnector } from "@goodstate/broadcast-connector";
import { SyncEngine } from "@goodstate/sync-engine";

const sync = new SyncEngine(store, new BroadcastConnector("my-app"));
```

The engine starts idle, as before, so call `connect()` after adding listeners. It keeps `connect()`, `retry()`, `dispose()`, `ready()`, `onStateChange()` and `onError()`. The channel name still defaults to `goodstate-default`.

The connector posts one message per change with every entry that change touched, instead of one message per entry, and the receiving contexts merge it as one change. The message format doesn't change, so tabs running the previous version still understand each other.
