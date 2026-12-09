---
"@goodstate/sync-engine": minor
---

`SyncEngine` sends one batch at a time and keeps the roots of a rejected batch, so an edit whose push failed reaches the peer without a reconnect.

Changes made in the same tick, or while a batch is in flight, go out together as the next batch, keeping only each root's latest entry. A rejected batch still goes to `onError` once. Its roots go out with the next change, `connectorDidReconnect`, `flush()` or a new connection. Nothing retries on a timer.

The engine never calls `Connector.send` while an earlier batch is unsettled, so a connector over storage that doesn't merge no longer needs to order its own writes. In return, `Connector.close()` should make a send in flight settle, for example by aborting its request, because the next connection's sends wait for it. A batch that fails while the engine isn't connected isn't reported.

`Connector.send` is now called on the microtask after a change instead of inside `store.mutate`, so code that checks for a send right after a change has to await first, for example with `flush()`.
