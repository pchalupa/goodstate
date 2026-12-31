---
"@goodstate/queue": minor
---

Adds `@goodstate/queue`, whose `FifoQueue` runs async work one piece at a time, in the order it was added.

```ts
import { FifoQueue } from "@goodstate/queue/fifo-queue";

const requests = new FifoQueue();
const save = (note: string) => requests.add(() => fetch("/note", { method: "PUT", body: note }));

await Promise.all([save("Buy milk"), save("Buy milk and bread")]);
```

`add` returns a promise with the result of the work, or rejects with its error. Work that fails doesn't stop the work after it.
