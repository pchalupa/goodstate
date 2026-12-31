# @goodstate/queue

Queues for async work that must not overlap.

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

`FifoQueue` runs work in the order you add it, one piece at a time. The second request above starts once the first one is over, so the server ends up with the newer note. `add` returns a promise with the result of the work. When the work fails, that promise rejects with its error and the queue goes on with the next piece.

Queues don't wait for each other, so add everything that must not overlap to the same one.

### Keep steps together

Add steps that belong together as one piece of work, so nothing else runs between them. Here two visits at once can't read the same number, so both are counted:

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

Don't await `add` inside work on the same queue. The inner work waits for the outer one, and the outer one for the inner one, so neither ever finishes.

### Send only the newest values

Use `BatchQueue` when only the newest value of a key matters, for example when you save settings while someone changes them. You give it the work once, and then you add values:

```ts
import { BatchQueue } from "@goodstate/queue/batch-queue";

const settings = new BatchQueue<string>(async (changes) => {
	const response = await fetch("/settings", { method: "PATCH", body: JSON.stringify(changes) });

	if (!response.ok) throw new Error(`Saving failed with status ${response.status}`);
});

await Promise.all([settings.add({ theme: "dark" }), settings.add({ theme: "light", language: "cs" })]);
```

This sends one request, with the light theme and the language. Values you add while a request is on its way wait, and go out together once it's over. So at most one batch waits, even when changes come faster than the server answers.

`add` returns a promise that resolves once the batch with your values is done. When the work fails, that promise rejects with its error and the queue keeps the values. They go out again with the next `add` or `flush`, unless newer ones replaced them. `fetch` doesn't reject when the server answers with an error, so the work above throws then.

Await `flush()` before your app stops. It resolves once everything you added before it is done, and it runs the work again for the values of a failed batch. Don't await `add` or `flush` inside the work of the same queue, because they wait for that work to finish.
