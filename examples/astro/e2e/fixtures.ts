import { once } from "node:events";

import { Store } from "@goodstate/store";
import { serve } from "@hono/node-server";
import { test as base, type Page } from "@playwright/test";
import { type Board, schema } from "example-schema";
import { createMemoryDatabase } from "example-server/memory-database";
import { createMemoryEventBus } from "example-server/memory-event-bus";
import { createServer } from "example-server/server";

export { expect } from "@playwright/test";

/** Sync server URL the page is built with, see `.env.test`. */
const remoteOrigin = "http://localhost:3202";

/** Seeds the test's sync server with boards. */
export type SeedBoards = (boards: Board[]) => Promise<void>;

export const test = base.extend<{ seedBoards: SeedBoards }>({
	seedBoards: async ({ context }, use) => {
		const db = createMemoryDatabase();
		const server = serve({
			fetch: createServer(db, createMemoryEventBus()).fetch,
			port: 0,
			hostname: "127.0.0.1",
		});

		await once(server, "listening");

		const address = server.address();

		if (!address || typeof address === "string") throw new Error("Sync server has no port");

		await context.route(`${remoteOrigin}/**`, (route) => {
			const url = new URL(route.request().url());

			url.hostname = "127.0.0.1";
			url.port = String(address.port);

			return route.continue({ url: url.href });
		});

		await use(async (boards) => {
			const store = new Store(schema);

			store.mutate((draft) => {
				draft.boards.push(...boards);
			});

			await db.update(store.encode().data);
		});

		if ("closeAllConnections" in server) server.closeAllConnections();

		await new Promise((resolve) => server.close(resolve));
	},
});

/** Fails the page's requests to the sync server with the status. */
export async function failRemote(page: Page, status: number): Promise<void> {
	await page.route(`${remoteOrigin}/**`, (route) => route.fulfill({ status }));
}
