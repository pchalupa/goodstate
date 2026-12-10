---
"@goodstate/entities": major
---

Add `Entity.holds(value)`, which tells whether `current` already is `value`. Subclasses of `Entity` must implement it.

Assigning `RGA.current` the items it already holds, in the same order, returns early. `Store.mutate` makes this assignment whenever a recipe rebuilds an array without adding, removing or moving rows, such as with `map`. Assigning `LWWMap.current` fields it already holds returns early too, without notifying the delegate. `LWWRegister` still stamps and notifies every assignment, so a repeated write keeps winning over concurrent remote writes.
