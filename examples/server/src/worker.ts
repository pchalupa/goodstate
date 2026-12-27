import { DurableObjectConnector } from "@goodstate/durable-object-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { DurableObject } from "cloudflare:workers";
import { schema } from "example-schema";
import type { Hono } from "hono";

import { createServer } from "./server.js";

/** Name of the one Durable Object every request goes to. */
const STORE_NAME = "goodstate-example";

/** Bindings from `wrangler.jsonc`. */
export interface Env {
	readonly STORE: DurableObjectNamespace<StoreObject>;
}

/** Durable Object that holds the store in memory, persists it in its storage and serves it at `/sync`. */
export class StoreObject extends DurableObject<Env> {
	private readonly server: Hono;

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);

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

	public override async fetch(request: Request): Promise<Response> {
		return this.server.fetch(request);
	}
}

/** Worker handler that sends every request to the one {@link StoreObject}, so all clients share its store. */
export default {
	fetch(request, env) {
		return env.STORE.getByName(STORE_NAME).fetch(request);
	},
} satisfies ExportedHandler<Env>;
