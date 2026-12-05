---
"@goodstate/entities": major
---

Entities throw their own errors from new `@goodstate/entities/errors/*` entries, one per error, instead of `TypeError`. Each extends `EntityError`, which extends `Error`.

- `EncodedEntityMalformedError` when an encoded entity, or the data or metadata of its kind, has the wrong shape.
- `EntityKindUnknownError` when `metadata.kind` names no registered entity class.
- `EntityMismatchError` from `Entity.assert`, `LWWRegister.assert`, `LWWMap.assert` and `RGA.assert`.
- `RGAItemsUnplacedError` when an encoded `RGA` has items its positions don't order, and its message lists their keys.

Code that catches `TypeError` from `Codec.decode`, `Store.merge` or an `assert` method no longer catches these. Catch `EntityError` or a specific subclass instead. The messages changed too, so match on the class, not the text.
