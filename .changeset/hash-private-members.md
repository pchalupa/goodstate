---
"@goodstate/backup": patch
"@goodstate/broadcast-connector": patch
"@goodstate/cache": patch
"@goodstate/durable-object-connector": patch
"@goodstate/entities": patch
"@goodstate/indexdb-connector": patch
"@goodstate/local-storage-connector": patch
"@goodstate/observable": patch
"@goodstate/redis-connector": patch
"@goodstate/schema": patch
"@goodstate/sse-connector": patch
"@goodstate/store": patch
"@goodstate/sync-engine": patch
"@goodstate/time": patch
---

Private class members are now JavaScript `#private` fields, so internal state is no longer reachable through bracket access such as `store["root"]`, and it no longer shows up in `Object.keys` or spreads of class instances.

If you wrap Goodstate instances in a Proxy-based reactivity library such as Vue's `reactive` or MobX's `observable`, their methods now throw a `TypeError`. Opt them out of proxying instead, for example with Vue's `markRaw(store)`.
