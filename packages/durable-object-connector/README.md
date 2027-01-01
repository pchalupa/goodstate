# @goodstate/durable-object-connector

Keep a store across restarts in [Cloudflare Durable Object storage](https://developers.cloudflare.com/durable-objects/api/storage-api/).

## Installation

Use a Worker with a Durable Object binding. Route requests for the same store to the same object, for example `env.STORE.getByName("board")`.

```sh
npm install @goodstate/durable-object-connector @goodstate/sync-engine @goodstate/store
```

## Usage

Your Worker supplies `Env` for its bindings, a shared [schema](https://github.com/pchalupa/goodstate/tree/main/packages/schema#usage) in `schema.ts` and a request handler in `serve.ts`. See the [working example](https://github.com/pchalupa/goodstate/blob/main/examples/server/src/worker.ts).

```ts
import { DurableObjectConnector } from "@goodstate/durable-object-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { DurableObject } from "cloudflare:workers";

import { schema } from "./schema";
import { serve } from "./serve";

export class StoreObject extends DurableObject<Env> {
	private readonly store = new Store(schema);
	private readonly sync = new SyncEngine(this.store, new DurableObjectConnector(this.ctx.storage));

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		this.sync.onError((error) => console.error(error));
	}

	public override async fetch(request: Request): Promise<Response> {
		this.sync.connect();
		this.sync.retry();
		await this.sync.ready();

		const response = await serve(this.store, request);

		if (request.method === "POST") await this.sync.flush();

		return response;
	}
}
```

- `connect()` starts the first connection. `retry()` restarts a disconnected engine. Both do nothing while connected.
- `ready()` waits for the initial state. Calling it alone on an idle engine waits indefinitely.
- `flush()` waits for earlier writes. Here `POST` is the only write route. If storage fails, return a failure so the client can retry.

## Storage

The connector reads the schema's root keys with `get(keys)`. Each batch uses one atomic `put(entries)`. Other keys stay untouched. Check Cloudflare's [key count and value size limits](https://developers.cloudflare.com/durable-objects/platform/limits/). Read and write errors go to `onError`.

## Testing

Replace `this.ctx.storage` with in-memory storage in a test.

```ts
import { MemoryStorage } from "@goodstate/durable-object-connector/tests/memory-storage";

const connector = new DurableObjectConnector(new MemoryStorage());
```
