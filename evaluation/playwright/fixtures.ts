import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { isString } from "@goodstate/guards/is-string";
import { Store } from "@goodstate/store";
import { serve } from "@hono/node-server";
import { type Browser, type BrowserContext, type BrowserType, test as base, type Page } from "@playwright/test";
import { copyPasskeys, enableAuthenticator, signIn, signUp } from "example-react/e2e-fixtures";
import { schema } from "example-schema";
import { createServer } from "example-server/server";

import { Kanban } from "../harness/app/kanban.ts";
import { type NetworkProfile, profiles } from "../harness/network/profiles.ts";
import { isAddressInfo, ShapingProxy } from "../harness/network/shaping-proxy.ts";
import type { EvaluationRecord, Session } from "../harness/results/records.ts";
import { createResultsWriter } from "../harness/results/results-writer.ts";
import { hasTimingProbe, installTimingProbe } from "../harness/timing/timing-probe.ts";

export { expect } from "@playwright/test";

const syncUrl = "http://localhost:3002/**";
const loopback = profiles.find((profile) => profile.name === "loopback");

if (loopback === undefined) throw new Error("Unknown network profile loopback");

/** The evaluation's own sync server and its store. */
export interface Remote {
	port: number;
	store: Store<typeof schema>;
}

/** Options of {@link Devices.open}. */
export interface DeviceOptions {
	/** Origin of the build to load, instead of the project's `baseURL`. */
	origin?: string;
	/** Whether the device signs in: a test's first such device signs up, later ones reuse its passkeys; on by default. */
	signedIn?: boolean;
	/** Whether the profile lives in a directory on disk, which {@link Device.restart} needs; off by default. */
	persistent?: boolean;
}

/** A simulated device: one browser context with its own shaping proxy to the sync server. */
export interface Device {
	readonly page: Page;
	readonly context: BrowserContext;
	readonly proxy: ShapingProxy;
	readonly session: Session;
	readonly app: Kanban;
	/** Reopens a persistent device in a new context on a blank page, with its passkeys, connectivity and timing probe. */
	restart(): Promise<void>;
	/** Emulates going offline, cutting open sync connections at the proxy, or comes back online. */
	setOnline(online: boolean): Promise<void>;
	/** Cuts the device off from the sync server while the app keeps loading, or lets it sync again. */
	setSyncing(syncing: boolean): Promise<void>;
}

/** The devices a test opens, all closed when it ends. */
export interface Devices {
	open(name: Session, options?: DeviceOptions): Promise<Device>;
}

/** Sink that appends records to the run's `records.jsonl`. */
export interface Writer {
	write(record: EvaluationRecord): void;
}

/** Returns the run folder that global setup created. */
export function runDirectory(): string {
	const directory = process.env.EVALUATION_RUN_DIR;

	if (directory === undefined || directory === "") {
		throw new Error("EVALUATION_RUN_DIR is not set; run through playwright test");
	}

	return directory;
}

/** Everything a device needs to launch and relaunch its browser context. */
interface DeviceSetup {
	session: Session;
	proxy: ShapingProxy;
	baseURL: string;
	browser: Browser;
	chromium: BrowserType;
	/** Profile directory of a persistent device, or `null` for a context that keeps nothing on disk. */
	userDataDir: string | null;
}

/** A device whose context and page are replaced on restart. */
class EvaluationDevice implements Device {
	public readonly session: Session;
	public readonly proxy: ShapingProxy;
	public readonly app: Kanban = new Kanban(this);
	private readonly setup: DeviceSetup;
	private currentContext: BrowserContext;
	private currentPage: Page;
	private offline = false;
	private syncBlocked = false;

	private constructor(setup: DeviceSetup, context: BrowserContext, page: Page) {
		this.setup = setup;
		this.session = setup.session;
		this.proxy = setup.proxy;
		this.currentContext = context;
		this.currentPage = page;
	}

	/** Opens a device's context and page, routed to its proxy and with a virtual authenticator. */
	public static async launch(setup: DeviceSetup): Promise<EvaluationDevice> {
		const { context, page } = await EvaluationDevice.openContext(setup);

		return new EvaluationDevice(setup, context, page);
	}

	private static async openContext(setup: DeviceSetup): Promise<{ context: BrowserContext; page: Page }> {
		let context: BrowserContext;
		let page: Page;

		if (setup.userDataDir === null) {
			context = await setup.browser.newContext({ baseURL: setup.baseURL, serviceWorkers: "allow" });
			page = await context.newPage();
		} else {
			context = await setup.chromium.launchPersistentContext(setup.userDataDir, {
				channel: "chromium",
				baseURL: setup.baseURL,
				serviceWorkers: "allow",
			});
			page = context.pages().at(0) ?? (await context.newPage());
		}

		await context.route(syncUrl, (route) => {
			const url = new URL(route.request().url());

			url.hostname = "127.0.0.1";
			url.port = String(setup.proxy.port);

			return route.continue({ url: url.href });
		});
		await enableAuthenticator(page);

		return { context, page };
	}

	public get page(): Page {
		return this.currentPage;
	}

	public get context(): BrowserContext {
		return this.currentContext;
	}

	public async restart(): Promise<void> {
		if (this.setup.userDataDir === null) throw new Error(`Device ${this.session} is not persistent`);

		const keeper = await this.setup.browser.newContext();
		const keeperPage = await keeper.newPage();
		const probed = hasTimingProbe(this.currentPage);

		try {
			await enableAuthenticator(keeperPage);
			await copyPasskeys(this.currentPage, keeperPage);
			await this.currentContext.close();

			const { context, page } = await EvaluationDevice.openContext(this.setup);

			this.currentContext = context;
			this.currentPage = page;
			await copyPasskeys(keeperPage, page);
		} finally {
			await keeper.close();
		}

		if (this.offline) await this.currentContext.setOffline(true);

		if (this.syncBlocked) await this.blockSync();

		if (probed) await installTimingProbe(this.currentPage);
	}

	public async setOnline(online: boolean): Promise<void> {
		this.offline = !online;
		await this.currentContext.setOffline(this.offline);

		if (this.offline) this.proxy.drop();
	}

	public async setSyncing(syncing: boolean): Promise<void> {
		this.syncBlocked = !syncing;

		if (syncing) {
			await this.currentPage.unroute(syncUrl);
		} else {
			await this.blockSync();
		}
	}

	/** Closes the context and proxy and removes the profile directory. */
	public async close(): Promise<void> {
		await this.currentContext.close();
		await this.proxy.close();

		if (isString(this.setup.userDataDir)) await rm(this.setup.userDataDir, { recursive: true, force: true });
	}

	private async blockSync(): Promise<void> {
		await this.currentPage.route(syncUrl, (route) => route.abort());
		this.proxy.drop();
	}
}

/** Playwright test with the evaluation's profile, sync server, devices and results writer. */
export const test = base.extend<{ profile: NetworkProfile; remote: Remote; devices: Devices; writer: Writer }>({
	profile: [loopback, { option: true }],
	remote: async ({ browserName: _browserName }, use) => {
		const store = new Store(schema);
		const server = serve({ fetch: createServer(store).fetch, port: 0, hostname: "127.0.0.1" });

		await once(server, "listening");

		const address = server.address();

		if (isAddressInfo(address)) {
			await use({ port: address.port, store });
		} else {
			throw new Error("Remote server has no port");
		}

		if ("closeAllConnections" in server) server.closeAllConnections();

		await new Promise((resolve) => server.close(resolve));
	},
	devices: async ({ browser, playwright, remote, profile }, use, testInfo) => {
		const opened: EvaluationDevice[] = [];
		let account: EvaluationDevice | null = null;

		await use({
			open: async (session, { origin, signedIn = true, persistent = false } = {}) => {
				const baseURL = origin ?? testInfo.project.use.baseURL;

				if (baseURL === undefined) throw new Error("Device has no origin and the project has no baseURL");

				const proxy = await ShapingProxy.start(remote.port);

				proxy.setProfile(profile);

				let userDataDir: string | null = null;

				if (persistent) userDataDir = await mkdtemp(join(tmpdir(), "evaluation-device-"));

				const device = await EvaluationDevice.launch({
					session,
					proxy,
					baseURL,
					browser,
					chromium: playwright.chromium,
					userDataDir,
				}).catch(async (error: unknown) => {
					await proxy.close();

					if (isString(userDataDir)) await rm(userDataDir, { recursive: true, force: true });

					throw error;
				});

				opened.push(device);

				if (signedIn) {
					if (account === null) {
						await signUp(device.page);
						account = device;
					} else {
						await copyPasskeys(account.page, device.page);
						await signIn(device.page);
					}
				}

				return device;
			},
		});

		await Promise.all(opened.map((device) => device.close()));

		const failures = opened.flatMap((device) =>
			device.proxy.listenerErrors().map((error) => `${device.session}: ${String(error)}`),
		);

		if (failures.length > 0) throw new Error(`Proxy listeners threw:\n${failures.join("\n")}`);
	},
	writer: async ({ browserName: _browserName }, use) => {
		await use(createResultsWriter(runDirectory()));
	},
});
