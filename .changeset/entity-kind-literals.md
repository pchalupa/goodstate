---
"@goodstate/entities": minor
---

`LWWRegister`, `GMap` and `RGA` type `kind` and the encoded `metadata.kind` as a literal instead of `string`, so `new LWWRegister("en").encode().metadata.kind` has the type `"LWWRegister"`. Checking `kind` now narrows a union of these classes. If you extend one of them and override `kind` or `encode()`, type the kind as that literal too, because `string` no longer compiles there.

`Entity` accepts the kind as an optional second type argument. In a class that extends `Entity<number, "Counter">`, TypeScript checks that you pass `"Counter"` to `super` and encode it as `metadata.kind`. Without the argument the kind stays `string`, so a class that extends `Entity<number>` compiles as before.
