import { Store } from "@goodstate/store";
import { priority, schema, status } from "example-schema";
import { describe, expect, it } from "vitest";

import { seedBoard } from "./seed";

const boardsOf = (store: Store<typeof schema>) => store.query((state) => state.boards);

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("seedBoard", () => {
	it("adds a board with the requested number of tickets and returns its id", () => {
		const store = new Store(schema);
		const id = seedBoard(store, { name: "Seeded", tickets: 25, seed: 1 });
		const [board] = boardsOf(store);

		expect(id).toMatch(uuid);
		expect(board?.id).toBe(id);
		expect(board?.name).toBe("Seeded");
		expect(board?.tickets).toHaveLength(25);
	});

	it("gives every ticket a version 4 UUID, a numbered title and no other content", () => {
		const store = new Store(schema);

		seedBoard(store, { name: "Seeded", tickets: 25, seed: 1 });

		const [board] = boardsOf(store);

		expect(board?.tickets.at(0)).toStrictEqual({
			id: expect.stringMatching(uuid),
			title: "Ticket 1",
			description: "",
			status: expect.any(String),
			priority: expect.any(String),
			assignee: "",
			labels: [],
			comments: [],
			links: [],
		});
		expect(board?.tickets.at(-1)?.title).toBe("Ticket 25");
		expect(board?.tickets.every((ticket) => uuid.test(ticket.id))).toBe(true);
	});

	it("spreads the tickets over every status and priority", () => {
		const store = new Store(schema);

		seedBoard(store, { name: "Seeded", tickets: 100, seed: 1 });

		const tickets = boardsOf(store).flatMap((board) => board.tickets);

		expect(new Set(tickets.map((ticket) => ticket.status))).toStrictEqual(new Set(status.literals));
		expect(new Set(tickets.map((ticket) => ticket.priority))).toStrictEqual(new Set(priority.literals));
	});

	it("produces the same board for the same seed", () => {
		const first = new Store(schema);
		const second = new Store(schema);

		expect(seedBoard(first, { name: "Seeded", tickets: 50, seed: 7 })).toBe(
			seedBoard(second, { name: "Seeded", tickets: 50, seed: 7 }),
		);
		expect(boardsOf(first)).toStrictEqual(boardsOf(second));
	});

	it("produces different tickets for different seeds", () => {
		const first = new Store(schema);
		const second = new Store(schema);

		seedBoard(first, { name: "Seeded", tickets: 50, seed: 1 });
		seedBoard(second, { name: "Seeded", tickets: 50, seed: 2 });

		expect(boardsOf(first)).not.toStrictEqual(boardsOf(second));
	});

	it("gives boards with the same seed but different names distinct board and ticket ids", () => {
		const store = new Store(schema);
		const first = seedBoard(store, { name: "First", tickets: 100, seed: 1 });
		const second = seedBoard(store, { name: "Second", tickets: 100, seed: 1 });
		const ids = store.query((state) => state.boards.flatMap((board) => board.tickets.map((ticket) => ticket.id)));

		expect(first).not.toBe(second);
		expect(new Set(ids).size).toBe(200);
	});

	it("rejects seeding a board whose id is already in the store", () => {
		const store = new Store(schema);

		seedBoard(store, { name: "Seeded", tickets: 10, seed: 1 });

		expect(() => seedBoard(store, { name: "Seeded", tickets: 10, seed: 1 })).toThrow("already has board");
		expect(store.query((state) => state.boards)).toHaveLength(1);
	});
});
