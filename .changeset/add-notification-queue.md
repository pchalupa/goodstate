---
"@goodstate/observable": minor
---

Adds `NotificationQueue`, which holds items until you flush it and then notifies about them in one call with repeats dropped. Use it to tell observers about an operation once, after it ends. Import it from `@goodstate/observable/notification-queue`.

```ts
const changeQueue = new NotificationQueue<string>((fields) => changeObservable.notify(fields));

changeQueue.enqueue("title");
changeQueue.enqueue("done");
changeQueue.enqueue("title");
changeQueue.flush(); // notifies once with ["title", "done"]
```
