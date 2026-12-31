---
"@goodstate/sync-engine": major
---

`SyncEngine` now encodes a root when it sends it, so edits made during a slow request are encoded once instead of once each. Several engines on one store no longer share an encoding, so each encodes the changed roots itself.

The `Replica` interface changed for this: `onChange` passes the names of the changed roots, and `encode` takes the names of the roots to return. If you pass a `Store`, upgrade `@goodstate/store` to the same version. If you wrote your own `Replica`, report names and return only the entries the engine asks for:

```ts
// Before
encode: () => ({ data: entries }),
onChange: (listener) => changes.subscribe((changed) => listener(changed)),

// After
encode: (roots) => ({ data: Object.fromEntries(roots.map((root) => [root, entries[root]])) }),
onChange: (listener) => changes.subscribe((changed) => listener(Object.keys(changed))),
```
