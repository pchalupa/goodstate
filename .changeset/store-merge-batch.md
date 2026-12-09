---
"@goodstate/store": major
---

`Store.merge(entries)` merges a batch of encoded entries keyed by root property in one change, replacing `merge(name, value)`, so one batch notifies `onChange` listeners once.

`merge` decodes every entry before it applies any. When one entry can't be decoded, it throws and leaves the store unchanged. Names the schema doesn't declare are ignored without being decoded, and an entry whose kind or key doesn't match its property is still ignored.

Wrap a single entry in an object:

```ts
// Before
store.merge(name, value);

// After
store.merge({ [name]: value });
```

Pass a whole `encode().data` or `onChange` batch as it is, instead of looping over its entries:

```ts
replica.merge(source.encode().data);
```
