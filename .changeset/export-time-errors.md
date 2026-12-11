---
"@goodstate/time": minor
---

Export the errors `@goodstate/time` throws, so you can tell a malformed timestamp from other failures, for example when `store.merge` rejects data from a peer. Import `TimeError`, `TimestampMalformedError` and `CounterOverflowError` from `@goodstate/time/errors/time-error`, `@goodstate/time/errors/timestamp-malformed-error` and `@goodstate/time/errors/counter-overflow-error`.
