---
"@goodstate/sync-engine": minor
---

`SyncEngine` sends one batch at a time and keeps the roots of a rejected batch, so an edit whose push failed reaches the peer without a reconnect.

Changes made while a batch is in flight go out together as the next batch, keeping only each root's latest entry. A rejected batch still goes to `onError` once. Its roots go out with the next change, `connectorDidReconnect`, `flush()` or a new connection. Nothing retries on a timer.

The engine never calls `Connector.send` while an earlier batch is unsettled, so a connector over storage that doesn't merge no longer needs to order its own writes. In return, `Connector.close()` should make a send in flight settle, for example by aborting its request, because the next connection's sends wait for it. A batch sent on a connection that has since closed is neither reported nor resent, because the next connection pushes the full state.
