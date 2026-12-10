---
"@goodstate/entities": patch
---

Assigning `RGA.current` the items it already holds, in the same order, returns early. `Store.mutate` makes this assignment whenever a recipe rebuilds an array without adding, removing or moving rows, such as with `map`.
