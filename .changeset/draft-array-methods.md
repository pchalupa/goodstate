---
"@goodstate/store": patch
---

`push`, `pop`, `shift`, `unshift`, `splice` and `reverse` on an array in a `mutate` recipe no longer make a draft of every item they shift. Removing or inserting a row near the start of a long list is faster: a one-row `splice` on 100,000 rows takes about half as long.
