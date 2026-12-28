import type { Locator, Page } from "@playwright/test";
import { choose, createBoard } from "example-react/e2e-fixtures";

import { expect, type Device, type Remote } from "../../playwright/fixtures.ts";

/** Title of the starting state's only ticket. */
export const ticketTitle = "Fix the sign-in error";

/** The fields of the starting state's ticket that scenarios compare. */
export interface TicketView {
	title: string;
	status: string;
	priority: string;
}

const ticketSource = `(() => {
	const store = window.goodstate;
	if (store === undefined) throw new Error("The page exposes no store as globalThis.goodstate");
	return store.query((state) => {
		const found = state.boards.flatMap((board) => board.tickets).find((ticket) => ticket.title === "${ticketTitle}");
		let view = null;
		if (found) view = { title: found.title, status: found.status, priority: found.priority };
		return view;
	});
})()`;

/** Reads the starting state's ticket on a page, or `null` when it is absent. */
export function readTicketOnPage(page: Page): Promise<TicketView | null> {
	return page.evaluate<TicketView | null>(ticketSource);
}

/** Returns the card of the starting state's ticket on a board page. */
export function ticketCard(page: Page): Locator {
	return page.getByRole("link", { name: new RegExp(`^${ticketTitle}`) });
}

/** A rendered card of the starting state's ticket. */
export interface CardView {
	/** Column the card sits in, or `null` outside any. */
	column: string | null;
	/** Priority the card's icon names, or `null` without one. */
	priority: string | null;
}

const priorityNamePrefix = "Priority: ";

/** Reads every visible card of the starting state's ticket on a board page, one entry per card. */
export function readCards(page: Page): Promise<CardView[]> {
	return ticketCard(page).evaluateAll(
		(cards, prefix) =>
			cards.map((card) => {
				const column = card.closest("section[aria-label]")?.getAttribute("aria-label") ?? null;
				const name = card.querySelector(`[role="img"][aria-label^="${prefix}"]`)?.getAttribute("aria-label");
				let priority: string | null = null;

				if (typeof name === "string") priority = name.slice(prefix.length);

				return { column, priority };
			}),
		priorityNamePrefix,
	);
}

/** Returns each card's column, in order. */
export function cardColumns(cards: ReadonlyArray<Pick<CardView, "column">>): Array<string | null> {
	return cards.map(({ column }) => column);
}

/** Returns each card's priority, in order. */
export function cardPriorities(cards: ReadonlyArray<Pick<CardView, "priority">>): Array<string | null> {
	return cards.map(({ priority }) => priority);
}

/** Creates board `Evaluation` with the ticket on `device` and waits for the server to hold it in Backlog at Medium. */
export async function createStartingState(device: Device, remote: Remote): Promise<void> {
	const { page } = device;
	const dialog = page.getByRole("dialog");

	await createBoard(page, "Evaluation");
	await page.getByRole("button", { name: "New ticket", exact: true }).click();
	await dialog.getByRole("textbox", { name: "Title" }).fill(ticketTitle);
	await choose(dialog.getByRole("combobox", { name: "Priority" }), "Medium");
	await dialog.getByRole("button", { name: "Create ticket" }).click();
	await expect(dialog).toBeHidden();
	await expect
		.poll(() =>
			remote.store.query((state) =>
				state.boards.some((board) =>
					board.tickets.some(
						(ticket) => ticket.title === ticketTitle && ticket.status === "backlog" && ticket.priority === "medium",
					),
				),
			),
		)
		.toBe(true);
}

/** Drags the ticket's card to the column named `column`, with the mouse in small steps as dnd-kit needs. */
export async function dragTicketTo(page: Page, column: string): Promise<void> {
	const card = await ticketCard(page).boundingBox();
	const target = await page.getByRole("region", { name: column, exact: true }).boundingBox();

	if (card === null || target === null) throw new Error("Card or column has no box");

	const from = { x: card.x + card.width / 2, y: card.y + card.height / 2 };
	const to = { x: target.x + target.width / 2, y: target.y + target.height / 2 };

	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(from.x + 10, from.y + 10, { steps: 5 });
	await page.mouse.move(to.x, to.y, { steps: 20 });
	await page.mouse.move(to.x, to.y + 1);
	await page.mouse.up();
}

/** Resolves once the page's IndexedDB stores the starting state's ticket with `status`. */
export async function waitForStored(page: Page, status: string): Promise<void> {
	await expect
		.poll(() =>
			page.evaluate(
				async ({ title, wanted }) => {
					const database = await new Promise<IDBDatabase>((resolve, reject) => {
						const request = indexedDB.open("example-react");

						request.onsuccess = () => resolve(request.result);
						request.onerror = () => reject(request.error);
					});

					const find = (value: unknown): boolean => {
						let found = false;

						if (typeof value === "object" && value) {
							const data = Reflect.get(value, "data");

							if (typeof data === "object" && data && Reflect.get(Reflect.get(data, "title") ?? {}, "data") === title) {
								found = Reflect.get(Reflect.get(data, "status") ?? {}, "data") === wanted;
							} else {
								found = Object.values(value).some(find);
							}
						}

						return found;
					};
					let matched = false;

					try {
						const names = Array.from(database.objectStoreNames);

						if (names.length > 0) {
							const transaction = database.transaction(names, "readonly");
							const stored = await Promise.all(
								names.map(
									(name) =>
										new Promise<unknown[]>((resolve, reject) => {
											const request = transaction.objectStore(name).getAll();

											request.onsuccess = () => resolve(request.result);
											request.onerror = () => reject(request.error);
										}),
								),
							);

							matched = stored.some(find);
						}
					} finally {
						database.close();
					}

					return matched;
				},
				{ title: ticketTitle, wanted: status },
			),
		)
		.toBe(true);
}

/** Resolves once the service worker is active and controls the page, reloading the page once if it doesn't yet. */
export async function waitForServiceWorkerControl(page: Page): Promise<void> {
	await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));

	if (await page.evaluate(() => navigator.serviceWorker.controller === null)) {
		await page.reload();
		await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
	}
}

/** Navigates to `url` and returns whether the service worker served the navigation, `false` when it failed. */
export async function openFromServiceWorker(page: Page, url: string): Promise<boolean> {
	let served = false;

	try {
		const response = await page.goto(url);

		served = response?.fromServiceWorker() ?? false;
	} catch {
		served = false;
	}

	return served;
}
