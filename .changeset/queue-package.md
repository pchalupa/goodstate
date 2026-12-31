---
"@goodstate/queue": minor
---

Adds `@goodstate/queue` with two queues for async work that must not overlap.

`FifoQueue` runs every piece of work, one at a time, in the order it was added:

```ts
import { FifoQueue } from "@goodstate/queue/fifo-queue";

const requests = new FifoQueue();
const save = (note: string) => requests.add(() => fetch("/note", { method: "PUT", body: note }));

await Promise.all([save("Buy milk"), save("Buy milk and bread")]);
```

`add` returns a promise with the result of the work, or rejects with its error. Work that fails doesn't stop the work after it.

`BatchQueue` merges the values that wait and runs its work on one batch at a time, with only the newest value of every key:

```ts
import { BatchQueue } from "@goodstate/queue/batch-queue";

const settings = new BatchQueue<string>(async (changes) => {
	const response = await fetch("/settings", { method: "PATCH", body: JSON.stringify(changes) });

	if (!response.ok) throw new Error(`Saving failed with status ${response.status}`);
});

await Promise.all([settings.add({ theme: "dark" }), settings.add({ theme: "light" })]); // one request
```

The values of a failed batch go out again with the next `add` or `flush`, unless newer ones replaced them.
