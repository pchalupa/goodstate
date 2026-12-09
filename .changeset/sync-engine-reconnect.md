---
"@goodstate/sync-engine": minor
---

`SyncEngine` has a `reconnect()` method that replaces the current connection with a new one, so an app can recover a connection that the engine still reports as connected, such as one whose stream stays open while pushes fail.

A connected engine closes its connector, opens it again, merges the initial state and pushes the full state. A disconnected engine connects again, as with `retry()`. An idle, connecting or disposed engine ignores the call.

```ts
addEventListener("online", () => remote.reconnect());
```

The engine still only reports a rejected push. To recover from one, call `reconnect()` after a delay from `onError`, since reconnecting at once loops against a peer that rejects every push.
