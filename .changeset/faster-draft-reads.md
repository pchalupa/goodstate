---
"@goodstate/store": patch
---

`Store.mutate` reads fields of a draft much faster when a recipe scans many objects, such as with `find` or `filter`, and `Store.query` builds snapshots faster. Reading a primitive field no longer copies the whole object into the draft.

A draft object now keeps each field as it was when the recipe first read it, instead of keeping every field from its first read. You notice this only when the same data changes while a draft of it is open, in a nested `mutate` or through a draft kept from an earlier recipe: a field the draft never read now keeps that newer change instead of being written back over it. Such a draft object can then combine old values of fields it read with new values of fields it didn't.
