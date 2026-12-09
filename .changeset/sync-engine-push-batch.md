---
"@goodstate/sync-engine": major
---

`SyncEngine` sends one batch of entries per change, and `Replica.merge(entries)` replaces `merge(name, value)`.

On connect, the engine sends `encode().data` as one batch. After that, it sends one batch per `onChange` notification with the entries that change touched. A rejected send goes to `onError` once for the whole batch. Received entries that the schema declares are merged with one `merge` call.

A custom `Replica` implements `merge(entries)` and applies the batch as one change. A `Store` from `@goodstate/store` already does.
