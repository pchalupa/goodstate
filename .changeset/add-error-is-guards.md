---
"@goodstate/backup": minor
"@goodstate/compression": minor
"@goodstate/entities": minor
"@goodstate/guards": minor
"@goodstate/indexdb-connector": minor
"@goodstate/redis-connector": minor
"@goodstate/schema": minor
"@goodstate/sse-connector": minor
"@goodstate/store": minor
"@goodstate/sync-engine": minor
"@goodstate/time": minor
---

Add a static `is` guard to every error class, so `BackupMalformedError.is(error)` narrows a caught value without `instanceof`.
