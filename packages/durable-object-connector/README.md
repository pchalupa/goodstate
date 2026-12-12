# @goodstate/durable-object-connector

Connector that persists a store in a [Cloudflare Durable Object](https://developers.cloudflare.com/durable-objects/)'s storage through a sync engine.

## Installation

```sh
npm install @goodstate/durable-object-connector @goodstate/sync-engine @goodstate/store
```

## Usage

Create the store in the Durable Object and pass a `DurableObjectConnector` with the object's storage to a `SyncEngine` from [`@goodstate/sync-engine`](https://github.com/pchalupa/goodstate/tree/main/packages/sync-engine). It loads the stored state when it connects and writes every change after that.

```ts
import { DurableObjectConnector } from "@goodstate/durable-object-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { DurableObject } from "cloudflare:workers";

export class StoreObject extends DurableObject {
	private readonly store = new Store(schema);
	private readonly sync = new SyncEngine(this.store, new DurableObjectConnector(this.ctx.storage));

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		this.sync.onError((error) => console.error(error));
	}

	public async fetch(request: Request): Promise<Response> {
		this.sync.connect();
		this.sync.retry();
		await this.sync.ready();

		return serve(this.store, request);
	}
}
```

Await `ready()` before each request. It connects the engine the first time, reconnects it after a failure, and waits until the stored state is loaded. To answer a write only once it's stored, await `flush()` after merging it.

Each top-level property of the schema is stored as its encoded value under its own key, and the connector reads and writes only those keys, so the object can keep other data in the same storage. A batch of changes is written in one `put`, which Cloudflare applies atomically. Mind the [storage limits](https://developers.cloudflare.com/durable-objects/platform/limits/) on the number of keys per call and the size of each value.

A Durable Object runs as one instance, so every client that reaches it shares one store and nothing needs to sync between instances. Route every request for a store to the same object, for example with `env.STORE.getByName("board")`.

The connector needs `get` with an array of keys and `put` with an object of entries, in the shape of [`ctx.storage`](https://developers.cloudflare.com/durable-objects/api/storage-api/). When a read or write fails, the engine passes the error to `onError`.

## Testing

`MemoryStorage` is an in-memory Durable Object storage for tests.

```ts
import { MemoryStorage } from "@goodstate/durable-object-connector/tests/memory-storage";

const sync = new SyncEngine(store, new DurableObjectConnector(new MemoryStorage()));
```
