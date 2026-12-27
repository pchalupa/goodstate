import { performance } from "node:perf_hooks";

import { profiles } from "../harness/network/profiles.ts";
import { type ConnectionKind, classifyRequestLine } from "../harness/network/shaping-proxy.ts";
import type { Session } from "../harness/results/records.ts";
import { checkRunnerClock, runnerClockAheadMs } from "../harness/scenario/functional.ts";
import { seedBoard } from "../harness/scenario/seed.ts";
import { pause } from "../harness/scenario/sync-helpers.ts";
import { estimateOffset } from "../harness/timing/clock-sync.ts";
import {
	assertStartingPriority,
	cardSelector,
	clockEntry,
	includesScenario,
	openSeededBoard,
	pickTimedTicket,
	priorityLabel,
	priorityLabels,
	seedFromEnvironment,
	toggled,
	trialsFromEnvironment,
	waitForLanding,
} from "../harness/timing/timing-helpers.ts";
import {
	armEnd,
	commitOption,
	endSentinel,
	installTimingProbe,
	openOption,
	readMarks,
	waitForSentinel,
} from "../harness/timing/timing-probe.ts";
import { expect, test } from "../playwright/fixtures.ts";

const stallLengthsMs: readonly number[] = [5_000, 30_000];
const editDelayMs = 200;
const missingTimeoutMs = 10_000;
const sentinelMarginMs = 2_000;
const settleBoundMs = 60_000;
const settlingBudgetMs = 30_000;
const boardSize = 10;
const boardName = "Stall 10";

/** A connection that a device's proxy accepted. */
interface Observed {
	session: Session;
	/** `performance.now()` when the proxy accepted the connection. */
	atMs: number;
	/** `unknown` until the proxy releases the connection's first request. */
	kind: ConnectionKind;
}

test.use({
	actionTimeout: 30_000,
	navigationTimeout: 30_000,
	trace: { mode: "retain-on-failure", snapshots: false, screenshots: false, sources: false },
});

const trials = trialsFromEnvironment(10);
const seed = seedFromEnvironment();
const profile = profiles
	.filter((candidate) => candidate.downKbps !== null)
	.toSorted((left, right) => (left.downKbps ?? Infinity) - (right.downKbps ?? Infinity))[0];

if (profile === undefined) throw new Error("No shaped profile");

if (includesScenario("13")) {
	for (const stallMs of stallLengthsMs) {
		test.describe(`13 edit during a stall under ${profile.name}`, () => {
			test.use({ profile });

			test(`13 edit during a ${stallMs} ms stall, ${trials} trials`, async ({ devices, remote, writer }) => {
				test.setTimeout(300_000 + trials * (stallMs + missingTimeoutMs + settlingBudgetMs));

				const a = await devices.open("A");
				const b = await devices.open("B");
				const boardId = seedBoard(remote.store, { name: boardName, tickets: boardSize, seed });
				const timed = pickTimedTicket(remote, boardId);

				for (const device of [a, b]) {
					await installTimingProbe(device.page);
					await openSeededBoard(device, boardName, boardSize, settleBoundMs);
				}

				await waitForLanding([a, b], timed.id, timed.priority, settleBoundMs);

				try {
					checkRunnerClock();
				} catch {
					throw new Error(`runner clock ahead by ${runnerClockAheadMs()} ms before 13 at ${stallMs} ms; batch aborted`);
				}

				const startOffsets = { A: await estimateOffset(a.page), B: await estimateOffset(b.page) };
				const card = cardSelector(timed.id);
				const dialog = a.page.getByRole("dialog");
				const combobox = dialog.getByRole("combobox", { name: "Priority" });
				let current = timed.priority;

				for (let trial = 0; trial < trials; trial++) {
					const next = toggled(current);

					await assertStartingPriority([a, b], timed.id, current, `Stall ${stallMs} ms, trial ${trial}`);
					await a.page.locator(card).click();
					await expect(combobox).toHaveText(priorityLabels[current]);
					await armEnd(b.page, card, priorityLabel(next));

					const box = await openOption(combobox, priorityLabels[next]);
					const observed = new Map<string, Observed>();
					const stopObserving = [a, b].flatMap((device) => [
						device.proxy.onConnection((atMs, id) => {
							observed.set(`${device.session}/${id}`, { session: device.session, atMs, kind: "unknown" });
						}),
						device.proxy.onRequest((id, requestLine) => {
							const entry = observed.get(`${device.session}/${id}`);

							if (entry) entry.kind = classifyRequestLine(requestLine);
						}),
					]);
					const stallStartMs = performance.now();
					let stallEndMs = stallStartMs + stallMs;
					const stalled = (async () => {
						await a.proxy.stall(stallMs);
						stallEndMs = performance.now();
					})();
					let ended: Promise<unknown> = Promise.resolve();

					await pause(Math.max(0, editDelayMs - (performance.now() - stallStartMs)));
					await commitOption(a.page, box, () => {
						ended = waitForSentinel(b.page, endSentinel, stallMs + missingTimeoutMs + sentinelMarginMs);
					});
					await stalled;
					await ended;

					const [local, received] = await Promise.all([readMarks(a.page), readMarks(b.page)]);

					if (local.start === null) throw new Error("The option commit set no start mark");

					const editMs = local.start - startOffsets.A.offsetMs;
					let editToDisplayMs: number | null = null;
					let stallEndToDisplayMs: number | null = null;
					let missing = true;

					if (typeof received.end === "number") {
						const displayMs = received.end - startOffsets.B.offsetMs;

						if (displayMs - stallEndMs <= missingTimeoutMs) {
							editToDisplayMs = displayMs - editMs;
							stallEndToDisplayMs = displayMs - stallEndMs;
							missing = false;
						}
					}

					await a.page.keyboard.press("Escape");
					await expect(dialog).toBeHidden();

					let landingError: unknown = null;

					try {
						await waitForLanding([a, b], timed.id, next, settleBoundMs);
					} catch (error) {
						landingError = error;
					}

					for (const stop of stopObserving) stop();

					const offsets = { A: await estimateOffset(a.page), B: await estimateOffset(b.page) };

					writer.write({
						kind: "stall",
						scenario: "13",
						profile: profile.name,
						boardSize,
						trial,
						seed,
						at: new Date().toISOString(),
						stallMs,
						editToDisplayMs,
						stallEndToDisplayMs,
						stallStartMs,
						stallEndMs,
						editOffsetMs: editMs - stallStartMs,
						connections: [...observed.values()]
							.map(({ session, atMs, kind }) => ({ session, atMs: atMs - stallStartMs, kind }))
							.toSorted((left, right) => left.atMs - right.atMs),
						missing,
						clock: { A: clockEntry(startOffsets.A, offsets.A), B: clockEntry(startOffsets.B, offsets.B) },
					});

					if (landingError === null) {
						current = next;
					} else {
						throw landingError;
					}
				}
			});
		});
	}
}
