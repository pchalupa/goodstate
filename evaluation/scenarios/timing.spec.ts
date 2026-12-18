import { performance } from "node:perf_hooks";

import type { Page, Response } from "@playwright/test";

import { logger } from "../harness/logger.ts";
import { type NetworkProfile, profiles } from "../harness/network/profiles.ts";
import { waitForQuiet } from "../harness/network/wait-for-quiet.ts";
import type { TimingRecord } from "../harness/results/records.ts";
import { checkRunnerClock, runnerClockAheadMs } from "../harness/scenario/functional.ts";
import { createRandom, seedBoard } from "../harness/scenario/seed.ts";
import { waitForServiceWorkerControl } from "../harness/scenario/starting-state.ts";
import { pause } from "../harness/scenario/sync-helpers.ts";
import { estimateOffset } from "../harness/timing/clock-sync.ts";
import { installLoadProbe, type LoadMarks, loadSentinel, readLoadMarks } from "../harness/timing/load-probe.ts";
import { watchServiceWorkers } from "../harness/timing/service-worker-watch.ts";
import {
	assertStartingPriority,
	cardSelector,
	cardsSelector,
	clockEntry,
	countTickets,
	hash,
	includesScenario,
	openSeededBoard,
	pickTimedTicket,
	priorityLabel,
	priorityLabels,
	seedFromEnvironment,
	toggled,
	trialsForBoardSize,
	waitForLanding,
} from "../harness/timing/timing-helpers.ts";
import {
	armEnd,
	chooseTimed,
	endSentinel,
	installTimingProbe,
	readMarks,
	type TimingMarks,
	waitForSentinel,
} from "../harness/timing/timing-probe.ts";
import { type Device, expect, test } from "../playwright/fixtures.ts";

type LoadVariant = "load-warm" | "load-cold" | "load-online";
type Sample = Pick<TimingRecord, "endMs" | "frameEndMs" | "latencyMs" | "frameLatencyMs" | "missing" | "lateArrivalMs">;

/** One direction of a propagation trial: who edits and who receives. */
interface Leg {
	sender: Device;
	receiver: Device;
	direction: "A->B" | "B->A";
	senderSession: "A" | "B";
	receiverSession: "A" | "B";
}

const missingTimeoutMs = 10_000;
const sentinelMarginMs = 2_000;
const pollMs = 50;
const quietMs = 500;
const bytesPerTicket = 1_600;
const baseBytes = 8_192;
const loadVariants: readonly LoadVariant[] = ["load-warm", "load-cold", "load-online"];

/** Milliseconds to send `bytes` at `kbps` (1 Kbps = 1,024 bit/s), or 0 when unlimited. */
function transferMs(bytes: number, kbps: number | null): number {
	let ms = 0;

	if (typeof kbps === "number") ms = (bytes * 8 * 1_000) / (kbps * 1_024);

	return ms;
}

/** A generous bound on how long a whole board takes to reach both devices and go quiet: a minute plus four estimated round trips with the whole root. */
function landingBoundMs(profile: NetworkProfile, size: number): number {
	const bytes = baseBytes + bytesPerTicket * size;
	const roundTripMs =
		4 * profile.oneWayDelayMs + transferMs(bytes, profile.upKbps) + transferMs(bytes, profile.downKbps);

	return 60_000 + 4 * roundTripMs;
}

/** Returns the unshaped `loopback` profile. */
function loopbackProfile(): NetworkProfile {
	const profile = profiles.find((candidate) => candidate.name === "loopback");

	if (profile === undefined) throw new Error("No loopback profile");

	return profile;
}

/** Throws with the batch name when the runner's logical clock is ahead of its wall clock. */
function checkClockBefore(batch: string): void {
	try {
		checkRunnerClock();
	} catch {
		throw new Error(`runner clock ahead by ${runnerClockAheadMs()} ms before ${batch}; batch aborted`);
	}
}

/** Builds the arrival fields of a sample from an end mark, converting page times to Node time with `offsetMs`; over the missing timeout counts as missing, and also records the late end when `landed` says the update landed within the trial's bound. */
function arrival(startMs: number, marks: TimingMarks | LoadMarks | null, offsetMs: number, landed = false): Sample {
	const missing: Sample = {
		endMs: null,
		frameEndMs: null,
		latencyMs: null,
		frameLatencyMs: null,
		missing: true,
		lateArrivalMs: null,
	};

	let sample = missing;

	if (marks && typeof marks.end === "number") {
		const endMs = marks.end - offsetMs;
		const latencyMs = endMs - startMs;

		if (latencyMs <= missingTimeoutMs) {
			let frameEndMs: number | null = null;
			let frameLatencyMs: number | null = null;

			if (typeof marks.frameEnd === "number") {
				frameEndMs = marks.frameEnd - offsetMs;
				frameLatencyMs = frameEndMs - startMs;
			}

			sample = { endMs, frameEndMs, latencyMs, frameLatencyMs, missing: false, lateArrivalMs: null };
		} else if (landed) {
			sample = { ...missing, lateArrivalMs: latencyMs };
		}
	}

	return sample;
}

/** Reads a page's marks again after landing when the end was not marked before, so an end that arrived after the sentinel timeout is kept; the end observer stays armed until it fires. */
async function rereadLate(page: Page, marks: TimingMarks): Promise<TimingMarks> {
	let reread = marks;

	if (marks.end === null) reread = await readMarks(page);

	return reread;
}

test.use({
	actionTimeout: 30_000,
	navigationTimeout: 30_000,
	trace: { mode: "retain-on-failure", snapshots: false, screenshots: false, sources: false },
});

const boardSizes = (process.env.EVALUATION_BOARD_SIZES || "10,1000").split(",").map((size) => Number(size.trim()));
const seed = seedFromEnvironment();
const propagation = { remote: includesScenario("4"), local: includesScenario("4a") };

if (boardSizes.some((size) => !Number.isInteger(size) || size < 1)) {
	throw new Error(`EVALUATION_BOARD_SIZES must list positive integers, got ${process.env.EVALUATION_BOARD_SIZES}`);
}

if (propagation.remote || propagation.local) {
	for (const size of boardSizes) {
		const trials = trialsForBoardSize(size);
		const random = createRandom(hash(`${seed}/${size}`));
		const shuffled = [...profiles];

		for (let index = shuffled.length - 1; index > 0; index--) {
			const other = Math.floor(random() * (index + 1));
			const item = shuffled[index];
			const swapped = shuffled[other];

			if (item === undefined || swapped === undefined) throw new Error("Shuffle index out of range");

			shuffled[index] = swapped;
			shuffled[other] = item;
		}

		for (const profile of shuffled) {
			test.describe(`timing on ${profile.name} with ${size} tickets`, () => {
				test.use({ profile });

				test(`4 and 4a, ${trials} trials per direction`, async ({ devices, remote, writer }) => {
					const boundMs = landingBoundMs(profile, size);

					test.setTimeout(180_000 + 3 * boundMs + 2 * trials * (30_000 + missingTimeoutMs + 2 * boundMs));
					checkClockBefore(`4/4a on ${profile.name} with ${size} tickets`);

					const a = await devices.open("A");
					const b = await devices.open("B");
					const name = `Timing ${size}`;
					const boardId = seedBoard(remote.store, { name, tickets: size, seed });
					const timed = pickTimedTicket(remote, boardId);
					const card = cardSelector(timed.id);
					const legs: Leg[] = [
						{ sender: a, receiver: b, direction: "A->B", senderSession: "A", receiverSession: "B" },
						{ sender: b, receiver: a, direction: "B->A", senderSession: "B", receiverSession: "A" },
					];

					for (const device of [a, b]) {
						await installTimingProbe(device.page);
						await openSeededBoard(device, name, size, boundMs);
					}

					await waitForLanding([a, b], timed.id, timed.priority, boundMs);

					const startOffsets = { A: await estimateOffset(a.page), B: await estimateOffset(b.page) };
					let current = timed.priority;

					for (let index = 0; index < 2 * trials; index++) {
						const leg = legs[index % 2];
						const trial = Math.floor(index / 2);

						if (leg === undefined) throw new Error("No leg for trial");

						const { sender, receiver } = leg;
						const next = toggled(current);
						const dialog = sender.page.getByRole("dialog");
						const combobox = dialog.getByRole("combobox", { name: "Priority" });

						await assertStartingPriority([a, b], timed.id, current, `Trial ${index}`);
						await sender.page.locator(card).click();
						await expect(combobox).toHaveText(priorityLabels[current]);
						await armEnd(receiver.page, card, priorityLabel(next));
						await armEnd(sender.page, card, priorityLabel(next));

						let ended: Promise<unknown> = Promise.resolve();

						await chooseTimed(combobox, priorityLabels[next], () => {
							ended = Promise.all([
								waitForSentinel(sender.page, endSentinel, missingTimeoutMs + sentinelMarginMs),
								waitForSentinel(receiver.page, endSentinel, missingTimeoutMs + sentinelMarginMs),
							]);
						});
						await ended;

						const [local, remoteMarks] = await Promise.all([readMarks(sender.page), readMarks(receiver.page)]);

						if (local.start === null) throw new Error("The option commit set no start mark");

						await sender.page.keyboard.press("Escape");
						await expect(dialog).toBeHidden();

						let landingError: unknown = null;

						try {
							await waitForLanding([a, b], timed.id, next, boundMs);
						} catch (error) {
							landingError = error;
						}

						const landed = landingError === null;
						const localMarks = landed ? await rereadLate(sender.page, local) : local;
						const receivedMarks = landed ? await rereadLate(receiver.page, remoteMarks) : remoteMarks;
						const offsets = { A: await estimateOffset(a.page), B: await estimateOffset(b.page) };
						const senderClock = clockEntry(startOffsets[leg.senderSession], offsets[leg.senderSession]);
						const receiverClock = clockEntry(startOffsets[leg.receiverSession], offsets[leg.receiverSession]);
						const startMs = local.start - startOffsets[leg.senderSession].offsetMs;
						const header: Pick<TimingRecord, "kind" | "profile" | "boardSize" | "trial" | "seed" | "at" | "startMs"> = {
							kind: "timing",
							profile: profile.name,
							boardSize: size,
							trial,
							seed,
							at: new Date().toISOString(),
							startMs,
						};

						if (propagation.remote) {
							writer.write({
								...header,
								scenario: "4",
								series: "remote",
								direction: leg.direction,
								...arrival(startMs, receivedMarks, startOffsets[leg.receiverSession].offsetMs, landed),
								clock: { [leg.senderSession]: senderClock, [leg.receiverSession]: receiverClock },
							});
						}

						if (propagation.local) {
							writer.write({
								...header,
								scenario: "4a",
								series: "local",
								direction: leg.senderSession,
								...arrival(startMs, localMarks, startOffsets[leg.senderSession].offsetMs, landed),
								clock: { [leg.senderSession]: senderClock },
							});
						}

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
}

if (includesScenario("4b")) {
	for (const size of boardSizes) {
		const trials = trialsForBoardSize(size);

		for (const variant of loadVariants) {
			test(`4b ${variant} with ${size} tickets, ${trials} trials`, async ({ devices, remote, writer }, testInfo) => {
				const batch = `4b ${variant} with ${size} tickets`;
				const boundMs = landingBoundMs(loopbackProfile(), size);
				const annotate = (description: string) => {
					testInfo.annotations.push({ type: "observation", description });
					logger.info({ scenario: "4b", variant, size }, description);
				};

				test.setTimeout(180_000 + 3 * boundMs + trials * (30_000 + missingTimeoutMs + boundMs));
				checkClockBefore(batch);

				const a = await devices.open("A");
				const name = `Timing ${size}`;

				seedBoard(remote.store, { name, tickets: size, seed });
				await openSeededBoard(a, name, size, boundMs);
				await waitForServiceWorkerControl(a.page);
				await waitForQuiet(a.proxy, quietMs, boundMs);
				await pause(1_000);

				const boardUrl = a.page.url();

				await installLoadProbe(a.page, { selector: "h1", text: name, countSelector: cardsSelector });

				const workers = await watchServiceWorkers(a.page);

				await a.setOnline(false);
				await a.page.goto(boardUrl);

				const primingDeadlineMs = performance.now() + boundMs;
				let primed: LoadMarks | null = null;

				let priming = true;

				while (priming && performance.now() <= primingDeadlineMs) {
					primed = await readLoadMarks(a.page).catch(() => null);

					if (primed && typeof primed.end === "number") {
						priming = false;
					} else {
						await pause(pollMs);
					}
				}

				const restored = await countTickets(a.page, name);
				const restoredWrongCount = restored !== size;

				if (primed === null || primed.end === null || restoredWrongCount) {
					throw new Error(`${batch}: the offline priming load restored ${restored} of ${size} tickets from IndexedDB`);
				}

				if (variant === "load-online") {
					await a.setOnline(true);
					await waitForQuiet(a.proxy, quietMs, boundMs);
				}

				const invalidTrials: number[] = [];
				const observerMs: number[] = [];

				for (let trial = 0; trial < trials; trial++) {
					await a.page.goto("about:blank");

					const statuses = workers.statuses();

					if (variant === "load-cold") {
						await workers.stopAll();
					} else if (statuses.length === 0 || statuses.some((status) => status !== "running")) {
						await a.page.goto(boardUrl);
						await a.page.goto("about:blank");
						await workers.waitFor("running");
					}

					const ended = waitForSentinel(a.page, loadSentinel, missingTimeoutMs + sentinelMarginMs);
					const startMs = performance.now();
					const problems: string[] = [];
					let response: Response | null = null;

					try {
						response = await a.page.goto(boardUrl, { waitUntil: "commit", timeout: missingTimeoutMs });

						if (response === null) problems.push("navigation returned no response");
					} catch (error) {
						problems.push(`navigation did not commit: ${String(error).split("\n")[0]}`);
					}

					await ended;

					const marks = await readLoadMarks(a.page).catch(() => null);
					const bypassedServiceWorker = response !== null && !response.fromServiceWorker();
					const miscounted = marks !== null && marks.end !== null && marks.counted !== size;

					if (bypassedServiceWorker) problems.push("navigation not served by the service worker");

					if (miscounted) problems.push(`${marks.counted} of ${size} cards at the end mark`);

					if (marks) observerMs.push(marks.observerMs);

					if (variant === "load-online") {
						await waitForQuiet(a.proxy, quietMs, boundMs);
					} else {
						await pause(250);
					}

					const first = await estimateOffset(a.page);
					const second = await estimateOffset(a.page);
					let sample = arrival(startMs, marks, first.offsetMs);
					let invalid: { invalid: string } | null = null;

					if (problems.length > 0) {
						invalidTrials.push(trial);
						sample = arrival(startMs, null, first.offsetMs);
						invalid = { invalid: problems.join("; ") };
					}

					writer.write({
						kind: "timing",
						scenario: "4b",
						profile: "unshaped",
						boardSize: size,
						trial,
						seed,
						at: new Date().toISOString(),
						series: variant,
						direction: "A",
						startMs,
						...sample,
						...invalid,
						clock: { A: clockEntry(first, second) },
					});
				}

				await workers.detach();

				if (invalidTrials.length > 0) {
					annotate(`invalid samples, recorded as missing: trials ${invalidTrials.join(", ")}`);
				}

				const sortedObserverMs = observerMs.toSorted((left, right) => left - right);

				annotate(
					`load probe observer cost before the end mark: median ${(sortedObserverMs[Math.floor(sortedObserverMs.length / 2)] ?? 0).toFixed(2)} ms, max ${(sortedObserverMs.at(-1) ?? 0).toFixed(2)} ms`,
				);
			});
		}
	}
}
