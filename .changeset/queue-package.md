---
"@goodstate/queue": minor
---

Adds `@goodstate/queue` with two queues for async work that must not overlap.

`FifoQueue` runs tasks one at a time, in the order they were added:

```ts
import { FifoQueue } from "@goodstate/queue/fifo-queue";

const requests = new FifoQueue();
const save = (note: string) => requests.add(() => fetch("/note", { method: "PUT", body: note }));

await Promise.all([save("Buy milk"), save("Buy milk and bread")]);
```

`add` returns a promise with the result of the task, or rejects with its error. A task that fails doesn't stop the next one.

`BatchQueue` merges the values that wait and processes one batch at a time, with only the newest value of every key:

```ts
import { BatchQueue } from "@goodstate/queue/batch-queue";

const settings = new BatchQueue<string>(async (changes) => {
	const response = await fetch("/settings", { method: "PATCH", body: JSON.stringify(changes) });

	if (!response.ok) throw new Error(`Saving failed with status ${response.status}`);
});

await Promise.all([settings.add({ theme: "dark" }), settings.add({ theme: "light" })]); // one request
```

The values of a failed batch go out again with the next `add` or `flush`, unless newer ones replaced them.
