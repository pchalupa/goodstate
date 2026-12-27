---
"@goodstate/entities": patch
---

`RGA.decode` now throws `EncodedEntityMalformedError` when two items in the list share a key but not a kind. Before, it threw a `TypeError` or kept whichever item came first. `RGA.merge` no longer throws when the other list has an item of another kind under one of this list's keys. It keeps this list's item, as `GMap.merge` does with fields.
