---
"@goodstate/store": major
---

`Store.onChange` now passes the names of the changed roots instead of their encoded entries, and `Store.encode` takes the names of the roots to encode. Listeners that ignore their argument don't need to change.

If a listener sends or saves the entries, as the `GET` route of a sync server does, get them from `encode`:

```ts
// Before
store.onChange((changes) => socket.send(JSON.stringify(changes)));

// After
store.onChange((roots) => socket.send(JSON.stringify(store.encode(roots).data)));
```

TypeScript doesn't report a listener that spreads its argument or passes it to `JSON.stringify`, so look for those yourself. Messages and stored data keep their format.
