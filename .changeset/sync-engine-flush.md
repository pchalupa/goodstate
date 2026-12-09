---
"@goodstate/sync-engine": minor
---

`SyncEngine.flush()` resolves once every pending root has been delivered, so a server can acknowledge a write only after it's stored. It also waits for changes made while it waits and resends roots left from an earlier failure.

```ts
store.merge(entries);
await sync.flush();
```

It rejects when a batch fails and nothing newer is queued, when the connection closes before the pending roots are delivered and the engine hasn't connected again by the time the batch in flight settles, and right away with a `SyncEngineNotConnectedError` when the engine isn't connected. `SyncEngineNotConnectedError` extends `SyncEngineError`, the new base class of the engine's errors, and both are exported from `@goodstate/sync-engine/errors/*`.
