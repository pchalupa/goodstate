import { once } from "node:events";

import { Store } from "@goodstate/store";
import { serve } from "@hono/node-server";
import { test as base, type Page } from "@playwright/test";
import { type Board, schema } from "example-schema";
import { createServer } from "example-server/server";

export { expect } from "@playwright/test";

/** Origin of `PUBLIC_REMOTE_URL` in `.env.test`, which the page is built with. */
const remoteOrigin = "http://localhost:3202";

/** Fixture that seeds the test's sync server with boards. */
export type SeedBoards = (boards: Board[]) => Promise<void>;

/** Playwright `test` whose `seedBoards` fixture points the page's sync requests at a fresh sync server. */
export const test = base.extend<{ seedBoards: SeedBoards }>({
	seedBoards: async ({ context }, use) => {
		const store = new Store(schema);
		const server = serve({
			fetch: createServer(store).fetch,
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
			store.mutate((draft) => {
				draft.boards.push(...boards);
			});
		});

		if ("closeAllConnections" in server) server.closeAllConnections();

		await new Promise((resolve) => server.close(resolve));
	},
});

/** Fails the page's requests to the sync server with the status. */
export async function failRemote(page: Page, status: number): Promise<void> {
	await page.route(`${remoteOrigin}/**`, (route) => route.fulfill({ status }));
}
