import type { Board, Status, Ticket } from "example-schema";
import { describe, expect, it } from "vitest";

import { store } from "@/store";

import { type BoardColumns, columnOf, dropTarget, groupByStatus, moveInPreview, moveTicket } from "./board-columns";

const columns = (partial: Partial<BoardColumns>): BoardColumns => ({
	backlog: [],
	todo: [],
	"in-progress": [],
	done: [],
	...partial,
});

describe("groupByStatus", () => {
	it("groups ticket ids by status in list order", () => {
		const tickets: Array<{ id: string; status: Status }> = [
			{ id: "a", status: "todo" },
			{ id: "b", status: "done" },
			{ id: "c", status: "todo" },
		];

		expect(groupByStatus(tickets)).toStrictEqual(columns({ todo: ["a", "c"], done: ["b"] }));
	});
});

describe("columnOf", () => {
	it("returns the status of the column holding a ticket", () => {
		expect(columnOf(columns({ done: ["a"] }), "a")).toBe("done");
	});

	it("returns the status itself for a column id", () => {
		expect(columnOf(columns({}), "in-progress")).toBe("in-progress");
	});

	it("returns undefined for an unknown id", () => {
		expect(columnOf(columns({}), "missing")).toBeUndefined();
	});
});

describe("moveInPreview", () => {
	it("moves a ticket down within its column", () => {
		const preview = columns({ todo: ["a", "b", "c"] });

		expect(moveInPreview(preview, "a", "c", false).todo).toStrictEqual(["b", "c", "a"]);
	});

	it("moves a ticket up within its column", () => {
		const preview = columns({ todo: ["a", "b", "c"] });

		expect(moveInPreview(preview, "c", "a", false).todo).toStrictEqual(["c", "a", "b"]);
	});

	it("moves a ticket into another column before the ticket it is over", () => {
		const preview = columns({ todo: ["a", "b"], done: ["x", "y"] });
		const moved = moveInPreview(preview, "a", "y", false);

		expect(moved.todo).toStrictEqual(["b"]);
		expect(moved.done).toStrictEqual(["x", "a", "y"]);
	});

	it("moves a ticket into another column after the ticket it is below", () => {
		const moved = moveInPreview(columns({ todo: ["a"], done: ["x", "y"] }), "a", "y", true);

		expect(moved.done).toStrictEqual(["x", "y", "a"]);
	});

	it("moves a ticket to the end of a column it is over", () => {
		const moved = moveInPreview(columns({ todo: ["a"], done: ["x"] }), "a", "done", false);

		expect(moved.todo).toStrictEqual([]);
		expect(moved.done).toStrictEqual(["x", "a"]);
	});

	it("returns the same columns when nothing moves", () => {
		const preview = columns({ todo: ["a", "b"] });

		expect(moveInPreview(preview, "a", "a", false)).toBe(preview);
		expect(moveInPreview(preview, "a", "todo", false)).toBe(preview);
		expect(moveInPreview(preview, "missing", "b", false)).toBe(preview);
	});
});

describe("dropTarget", () => {
	it("returns the column and the tickets around the dropped one", () => {
		expect(dropTarget(columns({ done: ["x", "a", "y"] }), "a")).toStrictEqual({
			status: "done",
			before: "y",
			after: "x",
		});
	});

	it("returns no neighbours for a ticket alone in its column", () => {
		expect(dropTarget(columns({ done: ["a"] }), "a")).toStrictEqual({
			status: "done",
			before: undefined,
			after: undefined,
		});
	});

	it("returns undefined for a ticket not on the board", () => {
		expect(dropTarget(columns({}), "a")).toBeUndefined();
	});
});

const ticket = (id: string, status: Status) => ({ id, status });

const storedTicket = (id: string, status: Status): Ticket => ({
	id,
	title: id,
	description: "",
	status,
	priority: "medium",
	assignee: "",
	labels: [],
	comments: [{ id: `${id}-comment`, author: "", createdAt: "", body: "Kept" }],
	links: [],
});

const board = (tickets: Ticket[]): Board => ({ id: "board", name: "Board", description: "", tickets });

describe("moveTicket", () => {
	it("places the ticket before the given ticket", () => {
		const tickets = [ticket("a", "todo"), ticket("b", "done")];

		moveTicket(tickets, "a", { status: "done", before: "b", after: undefined });

		expect(tickets).toStrictEqual([ticket("a", "done"), ticket("b", "done")]);
	});

	it("places the ticket after the given ticket when nothing follows it", () => {
		const tickets = [ticket("a", "todo"), ticket("b", "todo"), ticket("hidden", "todo")];

		moveTicket(tickets, "a", { status: "todo", before: undefined, after: "b" });

		expect(tickets).toStrictEqual([ticket("b", "todo"), ticket("a", "todo"), ticket("hidden", "todo")]);
	});

	it("falls back to the ticket before when the ticket to place before is gone", () => {
		const tickets = [ticket("a", "todo"), ticket("b", "done"), ticket("c", "done")];

		moveTicket(tickets, "a", { status: "done", before: "removed", after: "b" });

		expect(tickets).toStrictEqual([ticket("b", "done"), ticket("a", "done"), ticket("c", "done")]);
	});

	it("places the ticket at the end of the list without neighbours", () => {
		const tickets = [ticket("a", "todo"), ticket("b", "done")];

		moveTicket(tickets, "a", { status: "in-progress", before: undefined, after: undefined });

		expect(tickets).toStrictEqual([ticket("b", "done"), ticket("a", "in-progress")]);
	});

	it("ignores a ticket that is not in the list", () => {
		const tickets = [ticket("a", "todo")];

		moveTicket(tickets, "missing", { status: "done", before: undefined, after: undefined });

		expect(tickets).toStrictEqual([ticket("a", "todo")]);
	});

	it("keeps the stored ticket and its fields when it moves to another column", () => {
		store.mutate((data) => {
			data.boards = [board([storedTicket("a", "todo"), storedTicket("b", "done")])];
		});

		store.mutate((data) => {
			moveTicket(data.boards[0]?.tickets ?? [], "a", { status: "done", before: "b", after: undefined });
		});

		const moved = store.query((data) => data.boards[0]?.tickets.find((candidate) => candidate.id === "a"));

		expect(moved?.status).toBe("done");
		expect(moved?.comments.map((comment) => comment.body)).toStrictEqual(["Kept"]);
		expect(store.query((data) => data.boards[0]?.tickets.map((candidate) => candidate.id))).toStrictEqual(["a", "b"]);
	});
});
