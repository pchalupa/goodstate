---
"@goodstate/observable": minor
---

`Observable.subscribe` accepts a `signal` option that unsubscribes the observer when it aborts, so one `AbortController` can clean up subscriptions and event listeners together.

```ts
changes.subscribe(listener, { signal: controller.signal });
```
