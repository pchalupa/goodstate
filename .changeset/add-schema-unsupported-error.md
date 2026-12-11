---
"@goodstate/store": major
---

`new Store(schema)` now throws `SchemaUnsupportedError` instead of a `TypeError` when the schema contains a type the store can't build entities for, so you can tell store errors apart from other failures. It extends the new `StoreError` base class, the parent of every `@goodstate/store` error.

Import them from `@goodstate/store/errors/schema-unsupported-error` and `@goodstate/store/errors/store-error`. If you caught this case with `error instanceof TypeError`, check for `SchemaUnsupportedError` instead.
