import { isArray } from "@goodstate/guards/is-array";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";
import { vi } from "vitest";

import { applyToTickets, type Field, fields, newTicket, type Operation } from "./operations.ts";

/** Id of the one board every replica works on. */
const boardId = "board";

/** The fields of a ticket that the properties read. */
interface TicketView {
	id: string;
	title: string;
	status: string;
	priority: string;
}

/** A ticket field's last-writer-wins register, read from encoded state. */
export interface Register {
	data: unknown;
	/** Encoded `Time` of the last write, as `<ISO time>+<counter>+<replica id>`. */
	timestamp: string;
}

/** A replica of the Kanban store with its own module instance, clock and replica id. */
export interface Replica {
	/** Replica id that ends every timestamp the replica writes. */
	id: string;
	server: boolean;
	/** Shift of the replica's `Date` from real time. */
	offsetMs: number;
	createBoard(ticketIds: readonly string[]): void;
	/** Applies `operation` when its ticket is on the board, or isn't for a create, and tells whether it did. */
	apply(operation: Operation): boolean;
	/** Encodes the whole state as a JSON payload for another replica's {@link Replica.receive}. */
	exchange(): string;
	receive(payload: string): void;
	/** Returns the decoded state, as the store's queries see it. */
	snapshot(): unknown;
	/** Returns the board's tickets in board order. */
	tickets(): TicketView[];
	/** Returns what {@link Replica.exchange} sends, parsed. */
	encoded(): unknown;
}

const realNow = Date.now.bind(Date);

/** Runs `work` with only `Date` faked, at the real time plus `offsetMs`; timers and `performance` stay real. */
function withClock<Result>(offsetMs: number, work: () => Result): Result {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(realNow() + offsetMs);

	let result: Result;

	try {
		result = work();
	} finally {
		vi.useRealTimers();
	}

	return result;
}

/** Reads `data` of an encoded entity, or `undefined` for other shapes. */
function dataOf(encoded: unknown): unknown {
	let data: unknown;

	if (isPlainObject(encoded)) data = encoded.data;

	return data;
}

/** Reads the items of an encoded list. */
function itemsOf(encoded: unknown): readonly unknown[] {
	const data = dataOf(encoded);
	let items: readonly unknown[] = [];

	if (isArray(data)) items = data;

	return items;
}

/** Reads the fields of an encoded map. */
function fieldsOf(encoded: unknown): Record<string, unknown> {
	const data = dataOf(encoded);
	let entries: Record<string, unknown> = {};

	if (isPlainObject(data)) entries = data;

	return entries;
}

/** Reads the title, status and priority registers of one encoded ticket's fields. */
function ticketRegisters(ticketFields: Record<string, unknown>): Partial<Record<Field, Register>> {
	const ticket: Partial<Record<Field, Register>> = {};

	for (const field of fields) {
		const register = ticketFields[field];

		if (isPlainObject(register) && isPlainObject(register.metadata)) {
			const { timestamp } = register.metadata;

			if (isString(timestamp)) ticket[field] = { data: register.data, timestamp };
		}
	}

	return ticket;
}

/** Reads the title, status and priority registers of every live ticket on the board from a replica's encoded state. */
export function readRegisters(encoded: unknown): Map<string, Partial<Record<Field, Register>>> {
	const registers = new Map<string, Partial<Record<Field, Register>>>();

	if (isPlainObject(encoded)) {
		const board = itemsOf(encoded.boards).find((item) => dataOf(fieldsOf(item).id) === boardId);

		for (const item of itemsOf(fieldsOf(board).tickets)) {
			const ticketFields = fieldsOf(item);
			const id = dataOf(ticketFields.id);

			if (isString(id)) registers.set(id, ticketRegisters(ticketFields));
		}
	}

	return registers;
}

/** Creates a replica on fresh module instances of the store, clock and schema, with its own clock and replica id. */
export async function createReplica(options: { offsetMs: number; server: boolean }): Promise<Replica> {
	vi.resetModules();

	const [{ Store }, { Time }, { schema }] = await Promise.all([
		import("@goodstate/store"),
		import("@goodstate/time"),
		import("example-schema"),
	]);
	const { offsetMs, server } = options;
	const store = withClock(offsetMs, () => new Store(schema));
	const id = new Time(0, 0).toString().split("+").at(-1) ?? "";

	const tickets = (): TicketView[] =>
		store.query(
			(state) =>
				state.boards
					.find((board) => board.id === boardId)
					?.tickets.map((ticket) => ({
						id: ticket.id,
						title: ticket.title,
						status: ticket.status,
						priority: ticket.priority,
					})) ?? [],
		);

	const exchange = (): string => JSON.stringify(store.encode().data);

	return {
		id,
		server,
		offsetMs,
		createBoard(ticketIds) {
			withClock(offsetMs, () =>
				store.mutate((draft) => {
					draft.boards.push({
						id: boardId,
						name: "Board",
						description: "",
						tickets: ticketIds.map((ticket) => newTicket(ticket, "todo")),
					});
				}),
			);
		},
		apply(operation) {
			const present = tickets().some((ticket) => ticket.id === operation.ticket);
			const applicable = present !== (operation.kind === "create");

			if (applicable) {
				withClock(offsetMs, () =>
					store.mutate((draft) => {
						const board = draft.boards.find((entry) => entry.id === boardId);

						if (board) applyToTickets(board.tickets, operation);
					}),
				);
			}

			return applicable;
		},
		exchange,
		receive(payload) {
			const entries: unknown = JSON.parse(payload);

			if (isPlainObject(entries)) {
				withClock(offsetMs, () => store.merge(entries));
			} else {
				throw new Error(`Payload is not an object: ${payload}`);
			}
		},
		snapshot() {
			return store.query((state) => state);
		},
		tickets,
		encoded() {
			const encoded: unknown = JSON.parse(exchange());

			return encoded;
		},
	};
}
