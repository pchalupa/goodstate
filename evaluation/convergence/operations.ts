import { isString } from "@goodstate/guards/is-string";
import { type Priority, priority, type Status, status, type Ticket } from "example-schema";
import { type Arbitrary, constant, constantFrom, nat, oneof, record, string } from "fast-check";

/** A ticket field the operations edit. */
export type Field = "title" | "status" | "priority";

/** Every field the operations edit. */
export const fields: readonly Field[] = ["title", "status", "priority"];

/** One user action on a replica's board; a `move` with `status` changes column as the app's `moveTicket` does. */
export type Operation =
	| { kind: "create"; ticket: string; status: Status }
	| { kind: "edit"; ticket: string; field: Field; value: string }
	| { kind: "delete"; ticket: string }
	| { kind: "move"; ticket: string; toIndex: number; status?: Status };

const createdPriority: Priority = "medium";

/** Returns a ticket titled `Ticket <id>` with medium priority and empty other fields. */
export function newTicket(id: string, ticketStatus: Status): Ticket {
	return {
		id,
		title: `Ticket ${id}`,
		description: "",
		status: ticketStatus,
		priority: createdPriority,
		assignee: "",
		labels: [],
		comments: [],
		links: [],
	};
}

/** Applies an edit, delete or move to the ticket it names, when the drafted list holds it. */
function changeTicket(tickets: Ticket[], operation: Exclude<Operation, { kind: "create" }>): void {
	const index = tickets.findIndex((ticket) => ticket.id === operation.ticket);
	const ticket = tickets[index];

	if (ticket) {
		if (operation.kind === "edit") {
			if (operation.field === "title") ticket.title = operation.value;

			const statusValue = status.literals.find((literal) => literal === operation.value);
			const priorityValue = priority.literals.find((literal) => literal === operation.value);

			if (operation.field === "status" && isString(statusValue)) ticket.status = statusValue;

			if (operation.field === "priority" && isString(priorityValue)) ticket.priority = priorityValue;
		} else if (operation.kind === "delete") {
			tickets.splice(index, 1);
		} else {
			tickets.splice(index, 1);

			if (isString(operation.status)) ticket.status = operation.status;

			tickets.splice(Math.min(operation.toIndex, tickets.length), 0, ticket);
		}
	}
}

/** Applies `operation` to a drafted ticket list, the way the app's dialogs and drag and drop change it. */
export function applyToTickets(tickets: Ticket[], operation: Operation): void {
	if (operation.kind === "create") {
		tickets.push(newTicket(operation.ticket, operation.status));
	} else {
		changeTicket(tickets, operation);
	}
}

/** Returns the fields `operation` writes with their values, none for a delete or a move without `status`. */
export function writtenFields(operation: Operation): Partial<Record<Field, string>> {
	let written: Partial<Record<Field, string>> = {};

	if (operation.kind === "create") {
		written = { title: `Ticket ${operation.ticket}`, status: operation.status, priority: createdPriority };
	} else if (operation.kind === "edit") {
		written = { [operation.field]: operation.value };
	} else if (operation.kind === "move" && isString(operation.status)) {
		written = { status: operation.status };
	}

	return written;
}

/** Generates creates, field edits, deletes and moves on `ticketIds`, with deletes the rarest. */
export function operationArbitrary(ticketIds: string[]): Arbitrary<Operation> {
	const ticket = constantFrom(...ticketIds);
	const statusValue = constantFrom(...status.literals);
	const create: Arbitrary<Operation> = record({ kind: constant("create"), ticket, status: statusValue });
	const editTitle: Arbitrary<Operation> = record({
		kind: constant("edit"),
		ticket,
		field: constant("title"),
		value: string({ minLength: 1, maxLength: 8 }),
	});
	const editStatus: Arbitrary<Operation> = record({
		kind: constant("edit"),
		ticket,
		field: constant("status"),
		value: statusValue,
	});
	const editPriority: Arbitrary<Operation> = record({
		kind: constant("edit"),
		ticket,
		field: constant("priority"),
		value: constantFrom(...priority.literals),
	});
	const remove: Arbitrary<Operation> = record({ kind: constant("delete"), ticket });
	const move: Arbitrary<Operation> = record(
		{ kind: constant("move"), ticket, toIndex: nat({ max: ticketIds.length }), status: statusValue },
		{ requiredKeys: ["kind", "ticket", "toIndex"] },
	);

	return oneof(
		{ arbitrary: create, weight: 2 },
		{ arbitrary: editTitle, weight: 2 },
		{ arbitrary: editStatus, weight: 2 },
		{ arbitrary: editPriority, weight: 2 },
		{ arbitrary: remove, weight: 1 },
		{ arbitrary: move, weight: 2 },
	);
}
