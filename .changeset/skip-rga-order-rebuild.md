---
"@goodstate/entities": patch
"@goodstate/store": patch
---

Reading `RGA.current` right after assigning it no longer rebuilds the order from every position the list has recorded, so `Store.query` is faster after a `Store.mutate` that adds, removes or moves array items. The saving grows with the number of moves a list has seen. A list still rebuilds its order after a merge.
