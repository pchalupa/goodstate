import type { Infer } from "@goodstate/schema";
import { expect, type Locator, type Page } from "@playwright/test";
import type { schema } from "example-schema";

import { type EncodedTicket, encodedTicket } from "./encoded.ts";

/** The state a page's store projects. */
export type BoardState = Infer<typeof schema>;

/** A ticket as a page's store projects it. */
export interface TicketState {
	id: string;
	title: string;
	status: string;
	priority: string;
	/** Estimate, a field only the next schema declares, so `undefined` on a build of the current one. */
	estimate: unknown;
	/** Keys of the projected ticket, sorted. */
	keys: string[];
}

/** Whatever shows the board: a device, whose page changes on restart, or a single page. */
export interface PageHost {
	readonly page: Page;
}

/** Page object that drives and reads the Kanban board on its host's current page. */
export class Kanban {
	readonly #host: PageHost;

	constructor(host: PageHost) {
		this.#host = host;
	}

	/** Runs `selector` in the page's `window.goodstate.query` from its source, so it can't use outside bindings. */
	public query<Result>(selector: (state: BoardState) => Result): Promise<Result> {
		return this.#host.page.evaluate<Result>(`(() => {
			if (window.goodstate === undefined) throw new Error("The page exposes no store as globalThis.goodstate");
			return window.goodstate.query(${selector.toString()});
		})()`);
	}

	/** Reads every ticket on the page's boards, or none when the store can't be read. */
	public tickets(): Promise<TicketState[]> {
		return this.query((state) =>
			state.boards
				.flatMap((board) => board.tickets)
				.map((ticket) => ({
					id: ticket.id,
					title: ticket.title,
					status: ticket.status,
					priority: ticket.priority,
					estimate: Reflect.get(ticket, "estimate"),
					keys: Object.keys(ticket).toSorted(),
				})),
		).catch(() => []);
	}

	/** Reads the ticket with `id`, or `null` when the page has none or its store can't be read. */
	public async ticketById(id: string): Promise<TicketState | null> {
		return (await this.tickets()).find((ticket) => ticket.id === id) ?? null;
	}

	/** Reads the ticket named `title`, or `null` when the page has none or its store can't be read. */
	public async ticketByTitle(title: string): Promise<TicketState | null> {
		return (await this.tickets()).find((ticket) => ticket.title === title) ?? null;
	}

	/** Reads the ticket with `id` from the page's encoded state, which keeps fields its schema doesn't declare. */
	public async encodedTicket(id: string): Promise<EncodedTicket | null> {
		const encoded = await this.#host.page
			.evaluate<string>(
				`(() => {
					if (window.goodstate === undefined) throw new Error("The page exposes no store as globalThis.goodstate");
					return JSON.stringify(window.goodstate.encode());
				})()`,
			)
			.catch(() => "null");

		return encodedTicket(JSON.parse(encoded), id);
	}

	/** Returns the card whose accessible name starts with `title`. */
	public card(title: string): Locator {
		return this.#host.page.getByRole("link", { name: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) });
	}

	/** Opens the ticket named `from` and renames it, saving on blur. */
	public async rename(from: string, to: string): Promise<void> {
		const { page } = this.#host;
		const dialog = page.getByRole("dialog");

		await expect(this.card(from)).toHaveCount(1);
		await this.card(from).click();
		await dialog.getByRole("textbox", { name: "Title" }).fill(to);
		await dialog.getByRole("textbox", { name: "Title" }).press("Tab");
		await page.keyboard.press("Escape");
		await expect(dialog).toBeHidden();
	}

	/** Adds tickets with the given titles to the `Evaluation` board through the store hook, one mutation each. */
	public async create(titles: readonly string[]): Promise<void> {
		for (const title of titles) {
			await this.#host.page.evaluate(`(() => {
				window.goodstate.mutate((draft) => {
					draft.boards.find((board) => board.name === "Evaluation").tickets.push({
						id: crypto.randomUUID(),
						title: ${JSON.stringify(title)},
						description: "",
						status: "backlog",
						priority: "low",
						assignee: "",
						labels: [],
						comments: [],
						links: [],
					});
				});
			})()`);
		}
	}

	/** Runs `mutation`, source that changes `ticket`, against the ticket with `id` through the store hook. */
	public async mutateTicket(id: string, mutation: string): Promise<void> {
		await this.#host.page.evaluate(`(() => {
			window.goodstate.mutate((draft) => {
				const ticket = draft.boards.flatMap((board) => board.tickets).find((candidate) => candidate.id === ${JSON.stringify(id)});
				${mutation}
			});
		})()`);
	}

	/** Starts collecting the current page's console errors and uncaught errors, and returns the list it fills. */
	public collectErrors(): string[] {
		const errors: string[] = [];

		this.#host.page.on("console", (message) => {
			if (message.type() === "error") errors.push(message.text());
		});
		this.#host.page.on("pageerror", (error) => {
			errors.push(error.message);
		});

		return errors;
	}
}
