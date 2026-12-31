---
"@goodstate/queue": minor
---

Adds `UniqueQueue`, which keeps each waiting item once and returns all of them when you flush it. Use it to handle everything one operation changed once, after it ends. Import it from `@goodstate/queue/unique-queue`.

```ts
const changedFields = new UniqueQueue<string>();

changedFields.add("title");
changedFields.add("done");
changedFields.add("title");
changedFields.flush(); // ["title", "done"]
```
