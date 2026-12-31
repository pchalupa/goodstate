---
"@goodstate/store": patch
---

`Store.query` reads faster after a change, because the store no longer checks a change counter on every part of the state. Reading 1,000 rows after one of them changed takes about a fifth less time in our benchmark. `@goodstate/store` no longer depends on `@goodstate/cache`.

A recipe that calls `store.mutate` on the same store and removes a row it also edited now triggers `onChange` twice instead of once. The state is the same.
