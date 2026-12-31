# @goodstate/queue

Queues for async tasks, batches of values and unique items.

## Installation

```sh
npm install @goodstate/queue
```

## Usage

```ts
import { FifoQueue } from "@goodstate/queue/fifo-queue";

const requests = new FifoQueue();
const save = (note: string) => requests.add(() => fetch("/note", { method: "PUT", body: note }));

await Promise.all([save("Buy milk"), save("Buy milk and bread")]);
```

`FifoQueue` runs tasks one at a time, in the order you add them. The second request above starts once the first one is over, so the server ends up with the newer note. `add` returns a promise with the result of the task. When the task fails, that promise rejects with its error and the queue goes on with the next one.

Queues don't wait for each other, so add everything that must not overlap to the same one.

### Keep steps together

Add steps that belong together as one task, so nothing else runs between them. Here two visits at once can't read the same number, so both are counted:

```ts
import { readFile, writeFile } from "node:fs/promises";

import { FifoQueue } from "@goodstate/queue/fifo-queue";

const visits = new FifoQueue();
const countVisit = () =>
	visits.add(async () => {
		const count = Number(await readFile("visits.txt", "utf8"));

		await writeFile("visits.txt", String(count + 1));
	});

await Promise.all([countVisit(), countVisit()]);
```

Don't await `add` inside a task on the same queue. The inner task waits for the outer one, and the outer one for the inner one, so neither ever finishes.

### Send only the newest values

Use `BatchQueue` when only the newest value of a key matters, for example when you save settings while someone changes them. You give it one function that processes every batch, and then you add values:

```ts
import { BatchQueue } from "@goodstate/queue/batch-queue";

const settings = new BatchQueue<string>(async (changes) => {
	const response = await fetch("/settings", { method: "PATCH", body: JSON.stringify(changes) });

	if (!response.ok) throw new Error(`Saving failed with status ${response.status}`);
});

await Promise.all([settings.add({ theme: "dark" }), settings.add({ theme: "light", language: "cs" })]);
```

This sends one request, with the light theme and the language. Values you add while a request is on its way wait, and go out together once it's over. So at most one batch waits, even when changes come faster than the server answers.

`add` returns a promise that resolves once the batch with your values is done. When your function fails, that promise rejects with its error and the queue keeps the values. They go out again with the next `add` or `flush`, unless newer ones replaced them. `fetch` doesn't reject when the server answers with an error, so the function above throws then.

Await `flush()` before your app stops. It resolves once everything you added before it is done, and it processes the values of a failed batch again. Don't await `add` or `flush` inside your function, because they wait for it to finish.

### Collect items until you need them

Use `UniqueQueue` when one operation can change the same thing several times and you want to handle it once, after the operation ends. `add` collects an item, and `flush` empties the queue and returns what it collected:

```ts
import { UniqueQueue } from "@goodstate/queue/unique-queue";

const changedFields = new UniqueQueue<string>();

changedFields.add("title");
changedFields.add("done");
changedFields.add("title");

changedFields.flush(); // ["title", "done"]
changedFields.flush(); // []
```

Every item comes back once, in the order you first added it. The queue compares items the way a `Set` does, so two objects with the same content are two items.

The queue isn't asynchronous, so it works in synchronous code too. It never flushes on its own, so items wait until you call `flush`. If the operation can throw, call it in a `finally` block.

Unlike `BatchQueue`, it has no function to hand the items to. Use what `flush` returns, because the queue doesn't keep those items.
