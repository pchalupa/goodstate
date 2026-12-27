import { once } from "node:events";
import { createConnection, createServer as createTcpServer, type Socket } from "node:net";

import { Store } from "@goodstate/store";
import { serve } from "@hono/node-server";
import { test as base, type BrowserContext, type CDPSession, expect, type Locator, type Page } from "@playwright/test";
import { schema } from "example-schema";
import { createServer } from "example-server/server";

export { expect, type Page } from "@playwright/test";

/** Options for opening another device in the same test. */
interface OpenDeviceOptions {
	passkeysFrom?: Page;
	/** Whether the device signs in with the copied passkeys once it opens. */
	signedIn?: boolean;
}

/** Function that opens a new browser context as another device sharing the test's sync server. */
export type OpenDevice = (options?: OpenDeviceOptions) => Promise<Page>;

/** Virtual authenticator of each device page. */
const authenticators = new WeakMap<Page, { client: CDPSession; authenticatorId: string }>();

/** Open sync connections of each device, cut when the device goes offline. */
const connections = new WeakMap<BrowserContext, Set<Socket>>();

/** Playwright test with a sync server of its own and a page that signs up first unless `signedIn` is false. */
export const test = base.extend<{ signedIn: boolean; remote: { port: number }; openDevice: OpenDevice }>({
	signedIn: [true, { option: true }],
	remote: async ({ browserName: _browserName }, use) => {
		const server = serve({
			fetch: createServer(new Store(schema)).fetch,
			port: 0,
			hostname: "127.0.0.1",
		});

		await once(server, "listening");

		const address = server.address();

		if (!address || typeof address === "string") throw new Error("Remote server has no port");

		await use({ port: address.port });

		if ("closeAllConnections" in server) server.closeAllConnections();

		await new Promise((resolve) => server.close(resolve));
	},
	context: async ({ context, remote }, use) => {
		const disconnect = await connectToRemote(context, remote.port);

		await use(context);
		await disconnect();
	},
	page: async ({ page, signedIn }, use) => {
		await enableAuthenticator(page);
		settleBeforeNavigating(page);

		if (signedIn) await signUp(page);

		await use(page);
	},
	openDevice: async ({ browser, remote }, use, testInfo) => {
		const contexts: BrowserContext[] = [];
		const disconnects: Array<() => Promise<void>> = [];

		await use(async ({ passkeysFrom, signedIn = false } = {}) => {
			const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL });

			contexts.push(context);
			disconnects.push(await connectToRemote(context, remote.port));

			const page = await context.newPage();

			await enableAuthenticator(page);

			if (passkeysFrom) await copyPasskeys(passkeysFrom, page);

			if (signedIn) await signIn(page);

			return page;
		});

		await Promise.all(contexts.map((context) => context.close()));
		await Promise.all(disconnects.map((disconnect) => disconnect()));
	},
});

/** Proxies a context's sync requests to the test's sync server, returning a function that stops the proxy. */
async function connectToRemote(context: BrowserContext, port: number) {
	const sockets = new Set<Socket>();
	const proxy = createTcpServer((client) => {
		const upstream = createConnection({ port, host: "127.0.0.1" });

		sockets.add(client);
		client.on("close", () => {
			sockets.delete(client);
			upstream.destroy();
		});
		client.on("error", () => upstream.destroy());
		upstream.on("close", () => client.destroy());
		upstream.on("error", () => client.destroy());
		client.pipe(upstream).pipe(client);
	});

	proxy.listen(0, "127.0.0.1");
	await once(proxy, "listening");

	const address = proxy.address();

	if (!address || typeof address === "string") throw new Error("Device proxy has no port");

	connections.set(context, sockets);
	await context.route("http://localhost:3002/**", (route) => {
		const url = new URL(route.request().url());

		url.port = String(address.port);
		url.hostname = "127.0.0.1";

		return route.continue({ url: url.href });
	});

	return async () => {
		for (const socket of sockets) socket.destroy();

		await new Promise((resolve) => proxy.close(resolve));
	};
}

/** Gives a page its own virtual passkey authenticator. */
export async function enableAuthenticator(page: Page) {
	const client = await page.context().newCDPSession(page);

	await client.send("WebAuthn.enable");

	const { authenticatorId } = await client.send("WebAuthn.addVirtualAuthenticator", {
		options: {
			protocol: "ctap2",
			transport: "internal",
			hasResidentKey: true,
			hasUserVerification: true,
			isUserVerified: true,
			automaticPresenceSimulation: true,
		},
	});

	authenticators.set(page, { client, authenticatorId });
}

/** Returns the virtual authenticator of a page opened by the fixtures. */
function authenticatorOf(page: Page) {
	const authenticator = authenticators.get(page);

	if (!authenticator) throw new Error("Page has no virtual authenticator");

	return authenticator;
}

/** Copies passkeys from one device to another, like a passkey synced through iCloud or Google. */
export async function copyPasskeys(from: Page, to: Page) {
	const source = authenticatorOf(from);
	const target = authenticatorOf(to);
	const { credentials } = await source.client.send("WebAuthn.getCredentials", {
		authenticatorId: source.authenticatorId,
	});

	for (const credential of credentials) {
		await target.client.send("WebAuthn.addCredential", { authenticatorId: target.authenticatorId, credential });
	}
}

/** Takes a device offline, cutting its open sync connections, or brings it back online. */
export async function setOnline(page: Page, online: boolean) {
	await page.context().setOffline(!online);

	if (online) return;

	for (const socket of connections.get(page.context()) ?? []) socket.end();
}

/** Cuts a device off from the sync server while the app keeps loading, or lets it sync again. */
export async function setSyncing(page: Page, syncing: boolean) {
	if (syncing) {
		await page.unroute("http://localhost:3002/**");
	} else {
		await page.route("http://localhost:3002/**", (route) => route.abort());

		for (const socket of connections.get(page.context()) ?? []) socket.end();
	}
}

/** Creates an account with a new passkey. */
export async function signUp(page: Page) {
	await page.goto("/sign-up");
	await page.getByLabel("Name").fill("Jan Novak");
	await page.getByRole("button", { name: "Continue with passkey" }).click();
	await page.waitForURL("/");
}

/** Signs in with a passkey already on the device, retrying until the account has synced. */
export async function signIn(page: Page) {
	await page.goto("/sign-in");

	const button = page.getByRole("button", { name: "Continue with passkey" });

	await button.waitFor();

	await expect(async () => {
		if (new URL(page.url()).pathname !== "/") await button.click({ timeout: 1_000 });

		await page.waitForURL("/", { timeout: 1_000 });
	}).toPass({ timeout: 10_000 });
}

/** Creates a board from the boards list and opens it. */
export async function createBoard(page: Page, name: string) {
	const dialog = page.getByRole("dialog");

	await page.goto("/");
	await page.getByRole("button", { name: "New board" }).first().click();
	await dialog.getByRole("textbox", { name: "Name" }).fill(name);
	await dialog.getByRole("button", { name: "Create board" }).click();
	await expect(dialog).toBeHidden();
	await page.getByRole("link", { name, exact: true }).click();
	await page.waitForURL("**/boards/*");
}

/** Opens a board from the boards list, waiting for it to sync to the device. */
export async function openBoard(page: Page, name: string) {
	await page.goto("/");
	await page.getByRole("link", { name, exact: true }).click();
	await page.waitForURL("**/boards/*");
}

/** Picks an option from a Radix select. */
export async function choose(combobox: Locator, option: string) {
	await combobox.click();
	await combobox.page().getByRole("option", { name: option, exact: true }).click();
}

/** Reads everything the app has written to its IndexedDB database as JSON. */
async function readPersisted(page: Page) {
	return page.evaluate(
		() =>
			new Promise<string>((resolve, reject) => {
				const request = indexedDB.open("example-react");

				request.onerror = () => reject(request.error);
				request.onsuccess = () => {
					const database = request.result;
					const names = [...database.objectStoreNames];

					if (names.length === 0) {
						database.close();
						resolve("[]");

						return;
					}

					const transaction = database.transaction(names, "readonly");
					const values: unknown[] = [];

					for (const name of names) {
						transaction.objectStore(name).getAll().onsuccess = (event) => {
							if (event.target instanceof IDBRequest) values.push(event.target.result);
						};
					}

					transaction.oncomplete = () => {
						database.close();
						resolve(JSON.stringify(values));
					};
					transaction.onerror = () => reject(transaction.error);
				};
			}),
	);
}

/** Waits until the app's IndexedDB database has written (or, with `present: false`, dropped) the text. */
export async function waitForPersisted(page: Page, text: string, { present = true } = {}) {
	await expect.poll(async () => (await readPersisted(page)).includes(text)).toBe(present);
}

/** Makes `goto` and `reload` wait for IndexedDB to settle, as the browser may drop a write in flight on unload. */
function settleBeforeNavigating(page: Page) {
	const { goto, reload } = page;

	page.goto = async (...args) => {
		await waitForPersistenceToSettle(page);

		return goto.apply(page, args);
	};
	page.reload = async (...args) => {
		await waitForPersistenceToSettle(page);

		return reload.apply(page, args);
	};
}

/** Waits until the app's IndexedDB database stops changing, for changes that leave no text to look for. */
async function waitForPersistenceToSettle(page: Page, quietMs = 500) {
	if (!page.url().startsWith("http")) return;

	let snapshot = await readPersisted(page);
	let quietSince = Date.now();

	await expect
		.poll(async () => {
			const current = await readPersisted(page);

			if (current !== snapshot) {
				snapshot = current;
				quietSince = Date.now();
			}

			return Date.now() - quietSince >= quietMs;
		})
		.toBe(true);
}
