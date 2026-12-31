---
"@goodstate/store": patch
---

A recipe that calls `mutate` on the same store keeps the inner change to every field it doesn't touch itself. The outer recipe could write the old value back when it had edited the same object, or had read an object or a list next to the field.
