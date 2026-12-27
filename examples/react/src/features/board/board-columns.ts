import { arrayMove } from "@dnd-kit/sortable";
import { type Status, status } from "example-schema";

/** Ticket ids of each board column, in board order. */
export type BoardColumns = Record<Status, string[]>;

/** Where a dropped ticket lands on the board. */
export interface DropTarget {
	status: Status;
	/** Id of the visible ticket it lands before, or `undefined` when it lands last in its column. */
	before: string | undefined;
	/** Id of the visible ticket it lands after, or `undefined` when it lands first in its column. */
	after: string | undefined;
}

/** Groups ticket ids by status, keeping list order. */
export function groupByStatus(tickets: ReadonlyArray<{ id: string; status: Status }>): BoardColumns {
	const columns: BoardColumns = { backlog: [], todo: [], "in-progress": [], done: [] };

	for (const ticket of tickets) {
		columns[ticket.status].push(ticket.id);
	}

	return columns;
}

/** Returns the column a ticket id or a column id belongs to. */
export function columnOf(columns: BoardColumns, id: string): Status | undefined {
	const literal = status.literals.find((candidate) => candidate === id);

	if (literal) return literal;

	return status.literals.find((candidate) => columns[candidate].includes(id));
}

/** Moves the active ticket to the dragged-over ticket or column, returning the same columns when nothing moves. */
export function moveInPreview(columns: BoardColumns, activeId: string, overId: string, below: boolean): BoardColumns {
	const from = columnOf(columns, activeId);
	const to = columnOf(columns, overId);

	if (!from || !to || activeId === overId) return columns;

	if (from === to) {
		const ids = columns[from];
		const overIndex = ids.indexOf(overId);

		if (overIndex === -1) return columns;

		return { ...columns, [from]: arrayMove(ids, ids.indexOf(activeId), overIndex) };
	}

	const target = columns[to].filter((id) => id !== activeId);
	let targetIndex = target.indexOf(overId);

	if (targetIndex === -1) {
		targetIndex = target.length;
	} else if (below) {
		targetIndex += 1;
	}

	target.splice(targetIndex, 0, activeId);

	return { ...columns, [from]: columns[from].filter((id) => id !== activeId), [to]: target };
}

/** Returns the column and the neighboring tickets of a ticket in the columns. */
export function dropTarget(columns: BoardColumns, activeId: string): DropTarget | undefined {
	const column = columnOf(columns, activeId);

	if (!column) return undefined;

	const ids = columns[column];
	const index = ids.indexOf(activeId);

	return { status: column, before: ids[index + 1], after: ids[index - 1] };
}

/** Moves the ticket with `id` to `target`: before `before`, else after `after`, else to the end of `tickets`. */
export function moveTicket<Ticket extends { id: string; status: Status }>(
	tickets: Ticket[],
	id: string,
	target: DropTarget,
): void {
	const from = tickets.findIndex((candidate) => candidate.id === id);

	if (from === -1) return;

	const [ticket] = tickets.splice(from, 1);

	if (!ticket) return;

	ticket.status = target.status;

	const beforeIndex = tickets.findIndex((candidate) => candidate.id === target.before);
	const afterIndex = tickets.findIndex((candidate) => candidate.id === target.after);
	let index = tickets.length;

	if (beforeIndex !== -1) {
		index = beforeIndex;
	} else if (afterIndex !== -1) {
		index = afterIndex + 1;
	}

	tickets.splice(index, 0, ticket);
}
