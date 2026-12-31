import { basename } from "node:path";

import type { Page } from "@playwright/test";

import { type Device, expect, type Remote, runDirectory } from "../../playwright/fixtures.ts";
import { waitForQuiet } from "../network/wait-for-quiet.ts";
import { pause } from "../scenario/sync-helpers.ts";
import type { ClockOffset } from "./clock-sync.ts";

/** A priority the timing trials toggle between. */
export type TimedPriority = "high" | "low";

/** Name the app shows for each timed priority. */
export const priorityLabels: Record<TimedPriority, string> = { high: "High", low: "Low" };

/** Selector of every ticket card on a board. */
export const cardsSelector = 'main a[href*="/tickets/"]';

const quietMs = 500;

/** Parses `EVALUATION_TRIALS`, the trials per series, falling back to `defaultTrials`. */
export function trialsFromEnvironment(defaultTrials: number): number {
	const parsed = Number(process.env.EVALUATION_TRIALS || String(defaultTrials));
	let trials: number;

	if (Number.isInteger(parsed) && parsed >= 1) {
		trials = parsed;
	} else {
		throw new Error(`EVALUATION_TRIALS must be a positive integer, got ${process.env.EVALUATION_TRIALS}`);
	}

	return trials;
}

/** Returns `EVALUATION_TRIALS`, or else 100 trials per series below 1,000 tickets and 30 from 1,000 up. */
export function trialsForBoardSize(size: number): number {
	let defaultTrials = 100;

	if (size >= 1_000) defaultTrials = 30;

	return trialsFromEnvironment(defaultTrials);
}

/** Tells whether `scenario` is among the comma-separated ids in `EVALUATION_SCENARIOS`, or the variable is unset. */
export function includesScenario(scenario: string): boolean {
	const filter = process.env.EVALUATION_SCENARIOS;
	let included = true;

	if (filter) {
		included = filter
			.split(",")
			.map((id) => id.trim())
			.includes(scenario);
	}

	return included;
}

/** Hashes text to an unsigned 32-bit integer with FNV-1a. */
export function hash(text: string): number {
	let value = 0x811c9dc5;

	for (const character of text) value = Math.imul(value ^ (character.codePointAt(0) ?? 0), 0x01000193);

	return value >>> 0;
}

/** Returns `EVALUATION_SEED`, or a seed derived from the run folder name, so every process of a run agrees on it. */
export function seedFromEnvironment(): number {
	const configured = process.env.EVALUATION_SEED;
	let seed: number;

	if (configured) {
		seed = parseSeed(configured);
	} else {
		seed = hash(basename(runDirectory()));
	}

	return seed;
}

/** Parses a configured `EVALUATION_SEED` as an unsigned 32-bit integer. */
function parseSeed(configured: string): number {
	const parsed = Number(configured);
	let seed: number;

	if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 0xffffffff) {
		seed = parsed;
	} else {
		throw new Error(`EVALUATION_SEED must be an unsigned 32-bit integer, got ${configured}`);
	}

	return seed;
}

/** Returns the other timed priority. */
export function toggled(priority: TimedPriority): TimedPriority {
	let other: TimedPriority = "high";

	if (priority === "high") other = "low";

	return other;
}

/** Returns the selector of a ticket's card on the board. */
export function cardSelector(ticketId: string): string {
	return `main a[href*="/tickets/${ticketId}"]`;
}

/** Returns the label of a card's priority icon, such as `Priority: High`. */
export function priorityLabel(priority: TimedPriority): string {
	return `Priority: ${priorityLabels[priority]}`;
}

/** Returns the first seeded ticket with High or Low priority on the board. */
export function pickTimedTicket(remote: Remote, boardId: string): { id: string; priority: TimedPriority } {
	const ticket = remote.store.query((state) =>
		state.boards.find((board) => board.id === boardId)?.tickets.find((candidate) => isTimed(candidate.priority)),
	);

	let picked: { id: string; priority: TimedPriority };

	if (ticket && isTimed(ticket.priority)) {
		picked = { id: ticket.id, priority: ticket.priority };
	} else {
		throw new Error("Seeded board has no High or Low ticket");
	}

	return picked;
}

/** Tells whether `priority` is one the timing trials toggle between. */
function isTimed(priority: string): priority is TimedPriority {
	return Object.hasOwn(priorityLabels, priority);
}

/** Reads a ticket's priority from a page's store, or `null` when the ticket is absent. */
function readPriority(page: Page, ticketId: string): Promise<string | null> {
	return page.evaluate<string | null>(`(() => {
		const store = window.goodstate;
		if (store === undefined) throw new Error("The page exposes no store as globalThis.goodstate");
		return store.query((state) => state.boards.flatMap((board) => board.tickets).find((ticket) => ticket.id === ${JSON.stringify(ticketId)})?.priority ?? null);
	})()`);
}

/** Counts the tickets on the board named `name` in a page's store. */
export function countTickets(page: Page, name: string): Promise<number> {
	return page.evaluate<number>(`(() => {
		const store = window.goodstate;
		if (store === undefined) throw new Error("The page exposes no store as globalThis.goodstate");
		return store.query((state) => state.boards.find((board) => board.name === ${JSON.stringify(name)})?.tickets.length ?? 0);
	})()`);
}

/** Opens the board named `name` from the boards list and waits until all of its tickets have synced to the device. */
export async function openSeededBoard(device: Device, name: string, size: number, timeoutMs: number): Promise<void> {
	const { page } = device;

	await page.goto("/");
	await page.getByRole("link", { name, exact: true }).click({ timeout: timeoutMs });
	await page.waitForURL("**/boards/*", { timeout: timeoutMs });
	await expect.poll(() => countTickets(page, name).catch(() => 0), { timeout: timeoutMs }).toBe(size);
	await expect(page.locator(cardsSelector)).toHaveCount(size, { timeout: timeoutMs });
}

/** Fails unless both sessions hold the ticket at `priority` and both cards show it. */
export async function assertStartingPriority(
	devices: readonly Device[],
	ticketId: string,
	priority: TimedPriority,
	label: string,
) {
	for (const device of devices) {
		const stored = await readPriority(device.page, ticketId);

		if (stored === priority) {
			await expect(
				device.page.locator(cardSelector(ticketId)).locator(`[aria-label="${priorityLabel(priority)}"]`),
				`${label}: ${device.session}'s card shows ${priorityLabel(priority)}`,
			).toHaveCount(1, { timeout: 5_000 });
		} else {
			throw new Error(`${label}: ${device.session} starts at ${stored}, expected ${priority}`);
		}
	}
}

/** Waits until both sessions hold the ticket at `priority` and both proxies are quiet, within `boundMs`. */
export async function waitForLanding(
	devices: readonly Device[],
	ticketId: string,
	priority: TimedPriority,
	boundMs: number,
) {
	const deadline = Date.now() + boundMs;
	let pending = true;

	while (pending) {
		const values = await Promise.all(devices.map((device) => readPriority(device.page, ticketId).catch(() => null)));

		if (values.every((value) => value === priority)) {
			pending = false;
		} else if (Date.now() > deadline) {
			throw new Error(
				`The change to ${priority} did not reach both sessions within ${boundMs} ms: [${values.join(", ")}]`,
			);
		} else {
			await pause(100);
		}
	}

	await Promise.all(devices.map((device) => waitForQuiet(device.proxy, quietMs, boundMs)));
}

/** A session's clock as timing and stall records keep it. */
export interface SessionClock {
	/** Offset of the first estimate, which converts the session's marks. */
	offsetMs: number;
	/** Larger error bound of the two estimates. */
	errorMs: number;
	/** Change of the offset from the first estimate to the second. */
	driftMs: number;
}

/** Returns a session's clock entry from the estimate that converts its marks and a later one. */
export function clockEntry(start: ClockOffset, current: ClockOffset): SessionClock {
	return {
		offsetMs: start.offsetMs,
		errorMs: Math.max(start.errorMs, current.errorMs),
		driftMs: current.offsetMs - start.offsetMs,
	};
}
