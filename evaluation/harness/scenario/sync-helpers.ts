import type { Page } from "@playwright/test";
import { choose } from "example-react/e2e-fixtures";

import { type Device, type Devices, expect, type Remote } from "../../playwright/fixtures.ts";
import { Kanban } from "../app/kanban.ts";
import type { ShapingProxy } from "../network/shaping-proxy.ts";
import { waitForQuiet } from "../network/wait-for-quiet.ts";
import { createStartingState, readTicketOnPage, ticketCard } from "./starting-state.ts";

/** The pause between two edits that the protocol requires to be at least one second apart. */
export const editGapMs = 1_100;

/** The longest a scenario waits for every session to show its expected values. */
export const settleTimeoutMs = 15_000;

/** A ticket as the sync scenarios compare it. */
export interface TicketRow {
	title: string;
	status: string;
	priority: string;
}

const ticketsSource = `(() => {
	const store = window.goodstate;
	if (store === undefined) throw new Error("The page exposes no store as globalThis.goodstate");
	return store.query((state) =>
		state.boards.flatMap((board) => board.tickets).map((ticket) => ({ title: ticket.title, status: ticket.status, priority: ticket.priority })),
	);
})()`;

/** Reads every ticket on a page's boards. */
export function readTickets(page: Page): Promise<TicketRow[]> {
	return page.evaluate<TicketRow[]>(ticketsSource);
}

/** Reads the only ticket on a page, or `null` when there is none or more than one. */
export async function readOnlyTicket(page: Page): Promise<TicketRow | null> {
	const tickets = await readTickets(page).catch(() => []);
	let only: TicketRow | null = null;

	if (tickets.length === 1) only = tickets.at(0) ?? null;

	return only;
}

/** How {@link settle} waits. */
export interface SettleOptions {
	/** Proxies to let go quiet before the final read. */
	proxies: readonly ShapingProxy[];
	/** Poll deadline, {@link settleTimeoutMs} by default. */
	timeoutMs?: number;
	/** Quiet period of the proxies and the pause after it, 1,000 ms by default. */
	quietMs?: number;
	/** Longest wait for a proxy to go quiet before reading anyway, 10,000 ms by default. */
	maxQuietWaitMs?: number;
	/** Whether to keep polling until the deadline after a match. */
	fullPeriod?: boolean;
}

/** The final read of {@link settle}. */
export interface Settled<Value> {
	value: Value;
	/** Whether the poll hit its deadline before a match or the final read doesn't match. */
	timedOut: boolean;
}

/** Waits `ms` milliseconds. */
export function pause(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Polls `read` until `done` accepts it, lets every proxy go quiet and returns a fresh read. */
export async function settle<Value>(
	read: () => Promise<Value>,
	done: (value: Value) => boolean,
	{ proxies, timeoutMs = settleTimeoutMs, quietMs = 1_000, maxQuietWaitMs = 10_000, fullPeriod = false }: SettleOptions,
): Promise<Settled<Value>> {
	const deadline = Date.now() + timeoutMs;
	let timedOut = true;
	let polling = true;

	while (polling && Date.now() < deadline) {
		let matched = false;

		try {
			matched = done(await read());
		} catch {
			matched = false;
		}

		if (matched) {
			timedOut = false;
			polling = fullPeriod;
		}

		if (polling) await pause(250);
	}

	await Promise.all(proxies.map((proxy) => waitForQuiet(proxy, quietMs, maxQuietWaitMs).catch(() => undefined)));
	await pause(quietMs);

	const value = await read();
	const accepted = done(value);

	return { value, timedOut: timedOut || !accepted };
}

/** Reads until the value stays identical (`===`) for `stableMs`, or returns the last read after `maxWaitMs`. */
export async function stableRead<Value>(
	read: () => Promise<Value>,
	stableMs = 1_000,
	maxWaitMs = 10_000,
): Promise<Value> {
	const deadline = Date.now() + maxWaitMs;
	let last = await read();
	let since = Date.now();
	let waiting = true;

	while (waiting && Date.now() < deadline) {
		await pause(200);

		const next = await read();

		if (next === last) {
			waiting = Date.now() - since < stableMs;
		} else {
			last = next;
			since = Date.now();
		}
	}

	return last;
}

/** Opens the ticket named `from` and renames it, saving on blur. */
export function renameTicket(page: Page, from: string, to: string): Promise<void> {
	return new Kanban({ page }).rename(from, to);
}

/** Opens the starting ticket and sets its priority, then closes the dialog. */
export async function changePriority(page: Page, priority: string): Promise<void> {
	const dialog = page.getByRole("dialog");

	await expect(ticketCard(page)).toHaveCount(1);
	await ticketCard(page).click();
	await choose(dialog.getByRole("combobox", { name: "Priority" }), priority);
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
}

/** Deletes the starting ticket through its dialog and confirmation. */
export async function deleteTicket(page: Page): Promise<void> {
	await expect(ticketCard(page)).toHaveCount(1);
	await ticketCard(page).click();
	await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
	await expect(ticketCard(page)).toHaveCount(0);
}

/** Adds tickets with the given titles to the `Evaluation` board through the store hook, one mutation each. */
export function createTickets(page: Page, titles: readonly string[]): Promise<void> {
	return new Kanban({ page }).create(titles);
}

/** Counts the columns that show the starting ticket's card. */
export function columnsShowingCard(page: Page): Promise<number> {
	return page
		.getByRole("region")
		.filter({ has: ticketCard(page) })
		.count();
}

/** Waits for exactly one card of the starting ticket, which the drag overlay briefly doubles. */
export async function expectOneCard(page: Page): Promise<void> {
	await expect(ticketCard(page)).toHaveCount(1);
}

/** Two devices on the starting state, both showing the ticket. */
export interface Pair {
	a: Device;
	b: Device;
	/** URL of the board page. */
	board: string;
}

/** Opens A and B, creates the starting state on A and waits until both show the ticket. */
export async function openPair(
	devices: Devices,
	remote: Remote,
	options: { persistentA?: boolean } = {},
): Promise<Pair> {
	const a = await devices.open("A", { persistent: options.persistentA ?? false });

	await createStartingState(a, remote);

	const board = a.page.url();
	const b = await devices.open("B");

	await b.page.goto(board);
	await showsStartingTicket(a);
	await showsStartingTicket(b);

	return { a, b, board };
}

/** Waits until a device shows the starting ticket in Backlog with Medium priority. */
export async function showsStartingTicket(device: Device): Promise<void> {
	await expect
		.poll(() => readTicketOnPage(device.page).catch(() => null))
		.toMatchObject({ status: "backlog", priority: "medium" });
}
