---
"@goodstate/guards": major
---

`assertArray`, `assertObject`, `assertPlainObject` and `assertString` now throw `AssertionFailedError` instead of a `TypeError`, so you can tell a failed guard apart from other failures. It extends the new `GuardError` base class, the parent of every `@goodstate/guards` error. `@goodstate/sse-connector` reports a malformed event to its delegate with this error too.

Import them from `@goodstate/guards/errors/assertion-failed-error` and `@goodstate/guards/errors/guard-error`. If you caught a failed assertion with `error instanceof TypeError`, check for `AssertionFailedError` instead.
