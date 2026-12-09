---
"@goodstate/broadcast-connector": major
"@goodstate/indexdb-connector": major
"@goodstate/local-storage-connector": major
"@goodstate/sse-connector": major
---

The package is renamed from `-sync` to `-connector`, because it exports a connector that you pass to a `SyncEngine` from `@goodstate/sync-engine`, instead of syncing a store by itself.

| Before                          | After                                |
| ------------------------------- | ------------------------------------ |
| `@goodstate/broadcast-sync`     | `@goodstate/broadcast-connector`     |
| `@goodstate/indexdb-sync`       | `@goodstate/indexdb-connector`       |
| `@goodstate/local-storage-sync` | `@goodstate/local-storage-connector` |
| `@goodstate/sse-sync`           | `@goodstate/sse-connector`           |

Replace the old package in your dependencies and update your imports. The exports and entry points don't change otherwise. The `-sync` packages get no further releases.
