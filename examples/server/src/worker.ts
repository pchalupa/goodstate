import { DurableObjectConnector, type DurableObjectStorage } from "@goodstate/durable-object-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { schema } from "example-schema";
import type { Hono } from "hono";

import { createServer } from "./server.js";

/** Name of the one Durable Object every request goes to. */
const STORE_NAME = "goodstate-example";

/** The part of a Durable Object's `ctx` the store uses. */
interface DurableObjectState {
	readonly storage: DurableObjectStorage;
}

/** The part of a Durable Object namespace binding the Worker uses. */
interface DurableObjectNamespace {
	getByName(name: string): { fetch(request: Request): Promise<Response> };
}

/** Bindings from `wrangler.jsonc`. */
export interface Env {
	readonly STORE: DurableObjectNamespace;
}

/** Durable Object that holds the store in memory, persists it in its storage and serves it at `/sync`. */
export class StoreObject {
	private readonly server: Hono;

	constructor(ctx: DurableObjectState) {
		const store = new Store(schema);
		const sync = new SyncEngine(store, new DurableObjectConnector(ctx.storage));

		sync.onError((error) => console.error("Durable Object storage failed", error));

		this.server = createServer(store, {
			flush: () => sync.flush(),
			ready: () => {
				sync.connect();
				sync.retry();

				return sync.ready();
			},
		});
	}

	public fetch(request: Request): Promise<Response> {
		return Promise.resolve(this.server.fetch(request));
	}
}

/** Sends every request to the one `StoreObject`, so all clients share its store. */
export default {
	fetch(request: Request, env: Env): Promise<Response> {
		return env.STORE.getByName(STORE_NAME).fetch(request);
	},
};
