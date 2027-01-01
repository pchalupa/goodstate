# @goodstate/queue

Choose a queue by what needs to happen when more work arrives.

| Queue                                               | Use it to                             | Example                |
| --------------------------------------------------- | ------------------------------------- | ---------------------- |
| [`FifoQueue`](#run-tasks-in-order)                  | Run every async task in order         | Save successive edits  |
| [`BatchQueue`](#send-only-the-newest-values)        | Keep the latest pending value per key | Save settings together |
| [`UniqueQueue`](#collect-items-until-you-need-them) | Collect distinct items synchronously  | Report changed fields  |

## Installation

```sh
npm install @goodstate/queue
```

## Run tasks in order

Use the same queue for tasks that must never overlap. **Never await another `add` on that queue inside a task.** Each task would wait for the other.

```ts
import { FifoQueue } from "@goodstate/queue/fifo-queue";

const requests = new FifoQueue();
const saved: string[] = [];
const save = (note: string) => requests.add(async () => saved.push(note));

await Promise.all([save("Buy milk"), save("Buy milk and bread")]);
console.log(saved);
```

The second save starts after the first finishes. Each `add` resolves with its task's result or rejects with its error. A failed task leaves the queue ready for the next one.

### Keep steps together

For a read, update and write, put all three steps in one task. This Node.js example needs an existing `visits.txt` containing a number.

```ts
import { readFile, writeFile } from "node:fs/promises";

const countVisit = () =>
	requests.add(async () => {
		const count = Number(await readFile("visits.txt", "utf8"));

		await writeFile("visits.txt", String(count + 1));
	});

await Promise.all([countVisit(), countVisit()]);
```

## Send only the newest values

```ts
import { BatchQueue } from "@goodstate/queue/batch-queue";

const settings = new BatchQueue<string>(async (changes) => {
	console.log(changes);
});

await Promise.all([settings.add({ theme: "dark" }), settings.add({ theme: "light", language: "cs" })]);
```

This logs one batch with `theme: "light"` and `language: "cs"`. While a batch runs, new values collect in one waiting batch.

- `add` resolves when its batch succeeds. On failure it rejects and the queue keeps the values for the next `add` or `flush`, unless newer values replace them.
- Make the processor throw on failure. With `fetch`, check `response.ok` yourself.
- Before shutdown, await `flush()` to finish earlier values and retry a failed batch.
- Inside the processor, awaiting `add` or `flush` on its own queue deadlocks.

## Collect items until you need them

```ts
import { UniqueQueue } from "@goodstate/queue/unique-queue";

const fields = new UniqueQueue<string>();

fields.add("title");
fields.add("done");
fields.add("title");

console.log(fields.flush());
console.log(fields.flush());
```

The first call returns `["title", "done"]`. The next returns `[]`. Items follow insertion order and `Set` equality, so distinct objects remain distinct. Only `flush()` empties the queue. Use `finally` if the operation can throw.
