---
"@goodstate/store": patch
---

`Store.mutate` hands out rows of a draft list faster when a recipe reads many of them, such as with `map`.
