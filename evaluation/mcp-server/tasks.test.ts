import { describe, expect, it } from "vitest";

import { type BoardState, boardNamed, ticketNamed, userNamed } from "./board.ts";
import { findTask, tasks } from "./tasks.ts";

/** Returns every `id` in a value, at any depth. */
function idsIn(value: unknown): string[] {
	const ids: string[] = [];

	JSON.stringify(value, (key, member: unknown) => {
		if (key === "id") ids.push(String(member));

		return member;
	});

	return ids;
}

const ticketsOf = (state: BoardState) => state.boards.flatMap(({ tickets }) => tickets);

/** The right answers, worked out from the board instead of written down. */
const answers: Record<string, (state: BoardState) => unknown> = {
	"open-high": (state) => ({
		count: ticketsOf(state).filter(({ priority, status }) => priority === "high" && status !== "done").length,
	}),
	"clara-now": (state) => ({
		titles: ticketsOf(state)
			.filter(({ assignee, status }) => assignee === userNamed(state, "Clara Hill").id && status === "in-progress")
			.map(({ title }) => title),
	}),
	"last-comment": (state) => {
		const { comments } = ticketNamed(state, "Crash when the camera is denied");
		const [latest] = comments.toSorted((first, second) => second.createdAt.localeCompare(first.createdAt));

		return { name: state.users.find(({ id }) => id === latest?.author)?.name };
	},
	"most-unassigned": (state) => {
		const [most] = state.boards
			.map(({ name, tickets }) => ({ name, count: tickets.filter(({ assignee }) => assignee === "").length }))
			.toSorted((first, second) => second.count - first.count);

		return { board: most?.name };
	},
	"unused-label": (state) => ({
		titles: ticketsOf(state)
			.filter(({ labels }) => labels.includes("security"))
			.map(({ title }) => title),
	}),
	"large-find": (state) => ({ status: ticketNamed(state, "Rotate the signing keys").status }),
};

describe("tasks", () => {
	it("has 18 tasks with their own ids and requests", () => {
		expect(tasks).toHaveLength(18);
		expect(new Set(tasks.map(({ id }) => id)).size).toBe(18);
		expect(new Set(tasks.map(({ request }) => request)).size).toBe(18);
	});

	it.each(tasks)("starts $id from the same board every time, and never shares it", ({ board }) => {
		const first = board();

		expect(first).toStrictEqual(board());

		first.boards.splice(0);

		expect(board().boards).not.toHaveLength(0);
	});

	it.each(tasks)("gives every row of $id its own id, and names none of them to the agent", (task) => {
		const ids = idsIn(task.board());

		expect(new Set(ids).size).toBe(ids.length);
		expect(ids).not.toContain("");
		expect(ids.filter((id) => task.request.includes(id))).toStrictEqual([]);
	});

	it.each(Object.entries(answers))("expects the answer the board gives for %s", (id, answer) => {
		const task = findTask(id);

		expect(answer(task.board())).toStrictEqual(task.expected);
	});

	it.each(tasks.filter(({ change }) => change))("asks for a change that makes a difference in $id", (task) => {
		const state = task.board();

		task.change?.(state);

		expect(state).not.toStrictEqual(task.board());
	});

	it("shifts the index the agent has read in every task where someone else edits", () => {
		const shifted = tasks.filter(({ meanwhile }) => meanwhile);

		expect(shifted.map(({ id }) => id)).toStrictEqual(["stale-status", "stale-delete", "stale-board"]);

		for (const { board, meanwhile } of shifted) {
			const state = board();
			const [firstBoard] = state.boards;
			const [firstTicket] = boardNamed(state, "Infrastructure").tickets;

			meanwhile?.(state);

			const moved = state.boards[0] !== firstBoard || boardNamed(state, "Infrastructure").tickets[0] !== firstTicket;

			expect(moved).toBe(true);
		}
	});

	it("gives a careless reader a wrong answer", () => {
		const state = findTask("open-high").board();
		const clara = userNamed(state, "Clara Hill").id;

		expect(ticketsOf(state).filter(({ priority }) => priority === "high")).toHaveLength(7);
		expect(ticketsOf(state).filter(({ assignee }) => assignee === clara)).toHaveLength(4);
		expect(ticketsOf(state).filter(({ title }) => title.toLowerCase().includes("login"))).toHaveLength(2);
	});

	it("adds 2,000 tickets for the large board, one of which has the title it asks for", () => {
		const small = ticketsOf(findTask("open-high").board());
		const large = ticketsOf(findTask("large-find").board());

		expect(small).toHaveLength(22);
		expect(large).toHaveLength(2_022);
		expect(large.filter(({ title }) => title === "Rotate the signing keys")).toHaveLength(1);
	});
});

describe("findTask", () => {
	it("lists the tasks when none has the id", () => {
		expect(() => findTask("nope")).toThrow('No task "nope". Tasks: open-high, clara-now,');
	});
});
