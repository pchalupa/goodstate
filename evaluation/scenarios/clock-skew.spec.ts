import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";
import { Time } from "@goodstate/time";
import type { Page } from "@playwright/test";
import { copyPasskeys, signIn, signUp } from "example-react/e2e-fixtures";

import type { Session, SkewRecord } from "../harness/results/records.ts";
import { clockGuardTitle, clockSkewCases, clockSkewTitle } from "../harness/scenario/clock-skew-cases.ts";
import { checkRunnerClock, runnerClockAheadMs } from "../harness/scenario/functional.ts";
import { createStartingState, ticketTitle } from "../harness/scenario/starting-state.ts";
import {
	editGapMs,
	pause,
	readOnlyTicket,
	renameTicket,
	settle,
	settleTimeoutMs,
	showsStartingTicket,
} from "../harness/scenario/sync-helpers.ts";
import { type Device, expect, runDirectory, test } from "../playwright/fixtures.ts";
import { expected } from "../protocol/expectations.ts";

const guardSkewMs = 120_000;
const skewToleranceMs = 1_000;
const pollMs = 100;
const renamedOnA = "Renamed on A";
const renamedOnB = "Renamed on B";

/** The title each device shows. */
interface Titles {
	/** A's title, or `null` when A doesn't show exactly one ticket. */
	A: string | null;
	/** B's title, or `null` when B doesn't show exactly one ticket. */
	B: string | null;
}

/** Waits at most `ms` for `promise`, resolving to `null` when it doesn't settle in time. */
function within<Value>(promise: Promise<Value>, ms: number): Promise<Value | null> {
	return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

/** Returns how far the page's `Date.now()` is from the Node runner's, taken at the midpoint of the round trip. */
async function dateOffsetMs(page: Page): Promise<number> {
	const before = Date.now();
	const pageNow = await page.evaluate(() => Date.now());
	const after = Date.now();

	return pageNow - (before + after) / 2;
}

/** Throws `runner clock ahead by <n> ms` when the runner's logical clock is over 1,000 ms ahead of its wall clock. */
function requireRunnerClock(): void {
	try {
		checkRunnerClock();
	} catch {
		throw new Error(`runner clock ahead by ${runnerClockAheadMs()} ms`);
	}
}

async function readTitles(a: Device, b: Device): Promise<Titles> {
	const [onA, onB] = await Promise.all([readOnlyTicket(a.page), readOnlyTicket(b.page)]);

	return { A: onA?.title ?? null, B: onB?.title ?? null };
}

/** Names the device whose rename a title came from, or `"neither"`. */
function titleWinner(title: string | null): Session | "neither" {
	let winner: Session | "neither" = "neither";

	if (title === renamedOnA) {
		winner = "A";
	} else if (title === renamedOnB) {
		winner = "B";
	}

	return winner;
}

/** Finds the timestamp of the encoded register whose value is `title`. */
function registerTimestamp(value: unknown, title: string): string | null {
	let found: string | null = null;

	if (isObject(value)) {
		const { metadata } = value;

		if (value.data === title && isObject(metadata) && isString(metadata.timestamp)) found = metadata.timestamp;

		const children = Object.values(value);

		for (let index = 0; found === null && index < children.length; index++) {
			found = registerTimestamp(children[index], title);
		}
	}

	return found;
}

/** Adds details a skew record has no field for to the test's annotations. */
function annotate(details: Record<string, unknown>): void {
	test.info().annotations.push({ type: "skew details", description: JSON.stringify(details) });
}

test.describe("scenario 14 clock skew", () => {
	test(clockGuardTitle, async ({ devices }) => {
		requireRunnerClock();

		const a = await devices.open("A", { signedIn: false });

		await a.page.clock.setSystemTime(Date.now() + guardSkewMs);
		await a.page.goto("/sign-in");
		await a.page.getByRole("button", { name: "Continue with passkey" }).waitFor();

		const offsetMs = await dateOffsetMs(a.page);
		const nodeStart = performance.now();
		const pageStart = await a.page.evaluate(() => performance.now());
		const timerMs = await within(
			a.page.evaluate(
				() =>
					new Promise<number>((resolve) => {
						const started = performance.now();

						setTimeout(() => resolve(performance.now() - started), 2_000);
					}),
			),
			10_000,
		);
		const nodeElapsedMs = performance.now() - nodeStart;
		const pageElapsedMs = (await a.page.evaluate(() => performance.now())) - pageStart;
		const intervalTicks = await within(
			a.page.evaluate(
				() =>
					new Promise<number>((resolve) => {
						let ticks = 0;
						const interval = setInterval(() => {
							ticks++;
						}, 100);

						setTimeout(() => {
							clearInterval(interval);
							resolve(ticks);
						}, 1_050);
					}),
			),
			10_000,
		);
		const frameFired = await within(
			a.page.evaluate(() => new Promise<boolean>((resolve) => requestAnimationFrame(() => resolve(true)))),
			5_000,
		);
		const offsetLaterMs = await dateOffsetMs(a.page);
		const wrapped = await a.page.evaluate(() => ({
			setTimeout: !String(setTimeout).includes("[native code]"),
			setInterval: !String(setInterval).includes("[native code]"),
			requestAnimationFrame: !String(requestAnimationFrame).includes("[native code]"),
			performanceNow: !String(performance.now).includes("[native code]"),
		}));
		const probe = {
			offsetMs,
			offsetLaterMs,
			timerMs,
			intervalTicks,
			pageElapsedMs,
			nodeElapsedMs,
			frameFired: frameFired === true,
			wrapped,
		};

		writeFileSync(
			join(runDirectory(), "fake-clock-guard.json"),
			`${JSON.stringify({ method: "setSystemTime", skewMs: guardSkewMs, ...probe }, null, "\t")}\n`,
		);
		annotate(probe);

		expect(Math.abs(probe.offsetMs - guardSkewMs), "Date offset").toBeLessThanOrEqual(skewToleranceMs);
		expect(Math.abs(probe.offsetLaterMs - guardSkewMs), "Date offset later").toBeLessThanOrEqual(skewToleranceMs);
		expect(probe.timerMs, "2 s timeout fired").not.toBeNull();
		expect(Math.abs((probe.timerMs ?? 0) - 2_000), "2 s timeout on time").toBeLessThanOrEqual(100);
		expect(probe.intervalTicks, "100 ms interval ticks in 1,050 ms").toBe(10);
		expect(probe.frameFired, "requestAnimationFrame fired").toBe(true);
		expect(Math.abs(probe.pageElapsedMs - probe.nodeElapsedMs), "performance.now() rate").toBeLessThanOrEqual(100);
	});

	for (const skewCase of clockSkewCases) {
		test(clockSkewTitle(skewCase), async ({ devices, remote, writer }) => {
			test.setTimeout(120_000);
			requireRunnerClock();

			const a = await devices.open("A", { signedIn: false });

			await a.page.clock.setSystemTime(Date.now() + skewCase.skewMs);
			await signUp(a.page);
			await createStartingState(a, remote);

			const board = a.page.url();
			const b = await devices.open("B", { signedIn: false });

			await copyPasskeys(a.page, b.page);
			await signIn(b.page);
			await b.page.goto(board);
			await showsStartingTicket(a);
			await showsStartingTicket(b);

			const offsetMs = await dateOffsetMs(a.page);

			if (Math.abs(offsetMs - skewCase.skewMs) > skewToleranceMs) {
				throw new Error(`A's clock is ${Math.round(offsetMs)} ms off, not ${skewCase.skewMs} ms`);
			}

			let userExpects = renamedOnB;
			let expectedTitle = expected("14b").A.ticket.title;
			let startedAt = 0;

			if (skewCase.scenario === "14a") {
				expectedTitle = expected("14a").A.ticket.title;
				await a.setOnline(false);
				await renameTicket(a.page, ticketTitle, renamedOnA);
				await expect.poll(() => readOnlyTicket(a.page)).toMatchObject({ title: renamedOnA });
				await pause(editGapMs);
				startedAt = performance.now();
				await renameTicket(b.page, ticketTitle, renamedOnB);
				await expect.poll(() => readOnlyTicket(b.page)).toMatchObject({ title: renamedOnB });
				await a.setOnline(true);
			} else if (skewCase.scenario === "14b") {
				await renameTicket(a.page, ticketTitle, renamedOnA);
				await expect.poll(() => readOnlyTicket(b.page)).toMatchObject({ title: renamedOnA });
				startedAt = performance.now();
				await renameTicket(b.page, renamedOnA, renamedOnB);
			} else {
				userExpects = renamedOnA;
				expectedTitle = expected("14c").A.ticket.title;
				await renameTicket(b.page, ticketTitle, renamedOnB);
				await expect.poll(() => readOnlyTicket(a.page)).toMatchObject({ title: renamedOnB });
				startedAt = performance.now();
				await renameTicket(a.page, renamedOnB, renamedOnA);
			}

			let lostWindowMs: SkewRecord["lostWindowMs"] = "over-cap";

			while (lostWindowMs === "over-cap" && performance.now() - startedAt < settleTimeoutMs) {
				const titles = await readTitles(a, b);

				if (titles.A === userExpects && titles.B === userExpects) {
					lostWindowMs = Math.round(performance.now() - startedAt);
				} else {
					await pause(pollMs);
				}
			}

			const settled = await settle(
				() => readTitles(a, b),
				(titles) => titles.A === expectedTitle && titles.B === expectedTitle,
				{ proxies: [a.proxy, b.proxy] },
			);
			let winningStampAheadMs: number | null = null;

			if (isString(settled.value.B)) {
				const timestamp = registerTimestamp(remote.store.encode(), settled.value.B);

				if (isString(timestamp)) winningStampAheadMs = Time.fromTimestamp(timestamp).getTime() - Date.now();
			}

			annotate({ userExpects, titles: settled.value, timedOut: settled.timedOut, winningStampAheadMs });

			const expectedWinner = expected(skewCase.scenario).A.winner;
			const winnerOnA = titleWinner(settled.value.A);
			let observedWinner: Session | "neither" = "neither";

			if (winnerOnA === titleWinner(settled.value.B)) observedWinner = winnerOnA;

			if (expectedWinner === "A" || expectedWinner === "B") {
				writer.write({
					kind: "skew",
					scenario: skewCase.scenario,
					profile: "unshaped",
					boardSize: null,
					trial: 0,
					seed: null,
					at: new Date().toISOString(),
					skewMs: skewCase.skewMs,
					expectedWinner,
					observedWinner,
					lostWindowMs,
					capMs: settleTimeoutMs,
				});
				annotate({ runnerClockAheadMsAfter: runnerClockAheadMs() });
				expect.soft(observedWinner, "observed winner").toBe(expectedWinner);
			} else {
				throw new Error(`Unexpected winner ${expectedWinner} in the protocol`);
			}
		});
	}
});
