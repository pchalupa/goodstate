---
"@goodstate/backup": major
"@goodstate/broadcast-connector": major
"@goodstate/cache": major
"@goodstate/durable-object-connector": major
"@goodstate/entities": major
"@goodstate/indexdb-connector": major
"@goodstate/local-storage-connector": major
"@goodstate/observable": major
"@goodstate/redis-connector": major
"@goodstate/schema": major
"@goodstate/sse-connector": major
"@goodstate/store": major
"@goodstate/sync-engine": major
"@goodstate/time": major
---

Private class members are now JavaScript `#private` fields, so internal state is no longer reachable through bracket access such as `store["root"]`, and it no longer shows up in `Object.keys` or spreads of class instances.

If you wrap Goodstate instances in a Proxy-based reactivity library such as Vue's `reactive` or MobX's `observable`, their methods now throw a `TypeError`. Opt them out of proxying instead, for example with Vue's `markRaw(store)`.
