import type { Store } from "@goodstate/store";
import { priority, type schema, status, type Ticket } from "example-schema";

/** Options for {@link seedBoard}. */
export interface SeedOptions {
	name: string;
	tickets: number;
	seed: number;
}

/** Returns a deterministic pseudo-random generator of numbers in [0, 1) (mulberry32). */
export function createRandom(seed: number): () => number {
	let state = seed >>> 0;

	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = state;

		value = Math.imul(value ^ (value >>> 15), value | 1);
		value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

/** Returns a version 4 UUID built from `random`. */
export function createId(random: () => number): string {
	const hex = (length: number) => Array.from({ length }, () => Math.floor(random() * 16).toString(16)).join("");
	const variant = (8 + Math.floor(random() * 4)).toString(16);

	return `${hex(8)}-${hex(4)}-4${hex(3)}-${variant}${hex(3)}-${hex(12)}`;
}

/** Returns one of the options, chosen by `random`. */
export function pick<Option>(options: readonly Option[], random: () => number): Option {
	const option = options[Math.floor(random() * options.length)];

	if (option === undefined) throw new Error("Cannot pick from no options");

	return option;
}

/** Adds a board with `tickets` tickets, deterministic for `seed` and `name`, to the store and returns the board id. */
export function seedBoard(store: Store<typeof schema>, { name, tickets, seed }: SeedOptions): string {
	let seedWithName = 0x811c9dc5 ^ seed;

	for (const character of name) {
		seedWithName = Math.imul(seedWithName ^ (character.codePointAt(0) ?? 0), 0x01000193);
	}

	const random = createRandom(seedWithName >>> 0);
	const boardId = createId(random);

	if (store.query((state) => state.boards.some((board) => board.id === boardId))) {
		throw new Error(`Store already has board ${boardId} (seed ${seed}, name ${name})`);
	}

	const entries: Ticket[] = Array.from({ length: tickets }, (_, index) => ({
		id: createId(random),
		title: `Ticket ${index + 1}`,
		description: "",
		status: pick(status.literals, random),
		priority: pick(priority.literals, random),
		assignee: "",
		labels: [],
		comments: [],
		links: [],
	}));

	store.mutate((draft) => {
		draft.boards.push({ id: boardId, name, description: "", tickets: entries });
	});

	return boardId;
}
