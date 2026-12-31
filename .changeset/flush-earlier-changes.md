---
"@goodstate/sync-engine": major
---

`SyncEngine.flush()` now waits only for changes made before it. Before, it also waited for changes made while it waited, so under steady changes it didn't finish until they paused.

When you shut down, stop making changes before the last `flush()`. A change made while it waits can get lost:

```ts
clearInterval(timer); // or whatever makes your changes
await sync.flush();
sync.dispose();
```

Don't call `flush()` or change the store right in an `onError` listener. Both now send the failed roots again at once, and that can repeat for as long as sending fails. Wait first, for example with `setTimeout`.

`flush()` also rejects at other times:

- When its batch fails, it rejects right away, even if newer changes wait to go out. Before, it waited until the roots went out again with those.
- When a batch that was already in flight fails, it sends that batch's roots once more and settles with the second attempt. Before, it rejected with the first error.
- When the connection closes and the batch in flight fails, it rejects with `SyncEngineNotConnectedError`. Before, it rejected with the connector's error.
- When the engine reconnects before the changes go out, it rejects with `SyncEngineNotConnectedError` if the engine isn't connected again by then. Before, it could resolve although the changes weren't delivered yet.

The engine no longer forgets a failed batch when an `onError` listener throws. Its roots stay pending and go out with the next batch.
