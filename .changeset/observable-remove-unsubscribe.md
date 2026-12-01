---
"@goodstate/observable": major
---

Removes `Observable.unsubscribe(observer)`. Call the function that `subscribe` or `once` returns, or pass a `signal` to `subscribe`, which also removes the subscription's abort listener.

```ts
// Before
changes.subscribe(listener);
changes.unsubscribe(listener);

// After
const unsubscribe = changes.subscribe(listener);
unsubscribe();
```

Subscribing the same observer twice now adds two subscriptions, and each returned function removes only its own.
