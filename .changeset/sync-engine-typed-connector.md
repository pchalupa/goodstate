---
"@goodstate/sync-engine": minor
---

`SyncEngine` is generic over its connector and exposes it as `connector`, typed as the one you pass in.

```ts
const remote = new SyncEngine(store, new SseConnector(url));

remote.connector; // SseConnector
```
