---
"@goodstate/store": patch
---

`Store.mutate` no longer assigns a list's rows when a recipe rewrites the list without adding, removing or moving rows, such as with `map`, which skips the list's reorder work.
