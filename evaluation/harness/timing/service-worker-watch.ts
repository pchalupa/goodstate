import type { CDPSession, Page } from "@playwright/test";

import { pause } from "../scenario/sync-helpers.ts";

/** A service worker version's running state as CDP reports it. */
type RunningStatus = "stopped" | "starting" | "running" | "stopping";

/** The fields of a CDP service worker version that the watch reads. */
interface WorkerVersion {
	versionId: string;
	status: string;
	runningStatus: RunningStatus;
}

/** Running state of a page's activated service worker versions, tracked through CDP. */
export interface ServiceWorkerWatch {
	statuses(): RunningStatus[];
	/** Waits until there are activated versions and all are in `status`, throwing after `timeoutMs`, 10 s by default. */
	waitFor(status: RunningStatus, timeoutMs?: number): Promise<void>;
	/** Stops every service worker, then waits like {@link ServiceWorkerWatch.waitFor} until they're `stopped`. */
	stopAll(timeoutMs?: number): Promise<void>;
	detach(): Promise<void>;
}

/** Opens a CDP session on `page` that tracks the running state of its context's activated service worker versions. */
export async function watchServiceWorkers(page: Page): Promise<ServiceWorkerWatch> {
	const session: CDPSession = await page.context().newCDPSession(page);
	const versions = new Map<string, WorkerVersion>();

	session.on("ServiceWorker.workerVersionUpdated", ({ versions: updated }) => {
		for (const version of updated) versions.set(version.versionId, version);
	});
	await session.send("ServiceWorker.enable");

	const statuses = () =>
		[...versions.values()].filter((version) => version.status === "activated").map((version) => version.runningStatus);
	const waitFor = async (status: RunningStatus, timeoutMs = 10_000) => {
		const deadline = Date.now() + timeoutMs;
		let pending = true;

		while (pending && Date.now() < deadline) {
			const current = statuses();

			if (current.length > 0 && current.every((candidate) => candidate === status)) pending = false;
			else await pause(20);
		}

		if (pending) throw new Error(`Service worker is not ${status} within ${timeoutMs} ms: [${statuses().join(", ")}]`);
	};

	return {
		statuses,
		waitFor,
		async stopAll(timeoutMs = 10_000) {
			await session.send("ServiceWorker.stopAllWorkers");
			await waitFor("stopped", timeoutMs);
		},
		async detach() {
			await session.detach();
		},
	};
}
