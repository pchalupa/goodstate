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
