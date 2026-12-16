---
"@goodstate/broadcast-connector": patch
"@goodstate/cache": patch
"@goodstate/durable-object-connector": patch
"@goodstate/entities": patch
"@goodstate/guards": patch
"@goodstate/id": patch
"@goodstate/indexdb-connector": patch
"@goodstate/local-storage-connector": patch
"@goodstate/observable": patch
"@goodstate/react": patch
"@goodstate/redis-connector": patch
"@goodstate/schema": patch
"@goodstate/sse-connector": patch
"@goodstate/store": patch
"@goodstate/sync-engine": patch
"@goodstate/time": patch
---

Every package now declares `"sideEffects": false`, so bundlers such as webpack can drop the modules you don't import.
