import { Store } from "@goodstate/store";
import { schema } from "example-schema";
import { describe, expect, it } from "vitest";

import { seedBoard } from "./seed";

const boardsOf = (store: Store<typeof schema>) => store.query((state) => state.boards);

describe("seedBoard", () => {
	it("adds a board with the requested number of tickets and returns its id", () => {
		const store = new Store(schema);
		const id = seedBoard(store, { name: "Seeded", tickets: 25, seed: 1 });
		const [board] = boardsOf(store);

		expect(board?.id).toBe(id);
		expect(board?.name).toBe("Seeded");
		expect(board?.tickets).toHaveLength(25);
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

	it("gives every ticket a unique id", () => {
		const store = new Store(schema);

		seedBoard(store, { name: "Seeded", tickets: 1000, seed: 3 });

		const ids = store.query((state) => state.boards.flatMap((board) => board.tickets.map((ticket) => ticket.id)));

		expect(new Set(ids).size).toBe(1000);
	});

	it("gives boards with the same seed but different names distinct ids", () => {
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
