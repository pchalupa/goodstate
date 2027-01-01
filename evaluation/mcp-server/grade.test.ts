import { describe, expect, it } from "vitest";

import { type BoardState, boardNamed, ticketNamed } from "./board.ts";
import { gradeRun } from "./grade.ts";
import { anything, findTask, newId, tasks } from "./tasks.ts";

/** Returns the board a task should end with, as the server saves it, after `adjust` has spoiled it. */
function finished(id: string, adjust: (state: BoardState) => void = () => {}): unknown {
	const task = findTask(id);
	const state = task.board();
	let rows = 0;

	task.meanwhile?.(state);
	task.change?.(state);
	adjust(state);

	const saved: unknown = JSON.parse(
		JSON.stringify(state, (_key, value: unknown) => {
			if (value === newId) {
				rows += 1;

				return `new-row-${rows}`;
			}

			if (value === anything) return "Some text";

			return value;
		}),
	);

	return saved;
}

/** Grades a finished board that `adjust` has spoiled, with the right answer. */
function gradeSpoiled(id: string, adjust: (state: BoardState) => void): string[] {
	const task = findTask(id);

	return gradeRun(task, { state: finished(id, adjust), answer: task.expected });
}

/** Changes the comment `comment-for-evan` adds. */
const spoilComment = (fields: Record<string, unknown>) => (state: BoardState) => {
	Object.assign(ticketNamed(state, "Upgrade the database").comments[0] ?? {}, fields);
};

describe("gradeRun", () => {
	it.each(tasks)("passes $id with the board and the answer it expects", (task) => {
		expect(gradeRun(task, { state: finished(task.id), answer: task.expected })).toStrictEqual([]);
	});

	it.each(tasks)("fails $id when the agent did nothing", (task) => {
		expect(gradeRun(task, { state: task.board(), answer: undefined })).not.toStrictEqual([]);
	});

	it("says where the board is wrong, what is there and what should be", () => {
		const task = findTask("login-bug");
		const [ann] = task.board().users;

		expect(gradeRun(task, { state: task.board(), answer: { changed: true } })).toStrictEqual([
			'/boards/0/tickets/1/status ("Login button does nothing on Firefox") is "todo", not "in-progress"',
			`/boards/0/tickets/1/assignee ("Login button does nothing on Firefox") is "", not "${ann?.id}"`,
		]);
	});

	it("fails a change nobody asked for", () => {
		const problems = gradeSpoiled("login-bug", (state) => {
			ticketNamed(state, "Dark mode").priority = "high";
		});

		expect(problems).toStrictEqual(['/boards/1/tickets/1/priority ("Dark mode") is "high", not "medium"']);
	});

	it("names the row that is in the wrong place once, not each of its properties", () => {
		const problems = gradeSpoiled("move-to-website", (state) => {
			const { tickets } = boardNamed(state, "Website");
			const [first, second, ...others] = tickets;

			if (first && second) tickets.splice(0, tickets.length, second, first, ...others);
		});

		expect(problems).toStrictEqual([
			'/boards/0/tickets/0 is "New pricing page", not "Crash when the camera is denied"',
			'/boards/0/tickets/1 is "Crash when the camera is denied", not "New pricing page"',
		]);
	});

	it("counts the rows when some are missing", () => {
		const problems = gradeSpoiled("delete-done", (state) => {
			boardNamed(state, "Website").tickets.pop();
		});

		expect(problems).toStrictEqual(['/boards/0/tickets ("Website") has 4 entries, not 5']);
	});

	it("fails a moved ticket that came back as a new row", () => {
		const problems = gradeSpoiled("move-to-website", (state) => {
			ticketNamed(state, "Crash when the camera is denied").id = "another-id";
		});

		expect(problems).toStrictEqual([
			'/boards/0/tickets/0 is a new "Crash when the camera is denied", not the one that was there',
		]);
	});

	it("fails a new row with an empty id", () => {
		expect(gradeSpoiled("comment-for-evan", spoilComment({ id: "" }))).toStrictEqual([
			"/boards/2/tickets/2/comments/0/id is empty",
		]);
	});

	it("fails a new row with the id of another", () => {
		const taken = ticketNamed(findTask("comment-for-evan").board(), "Dark mode").id;

		expect(gradeSpoiled("comment-for-evan", spoilComment({ id: taken }))).toStrictEqual([
			'/boards/2/tickets/2/comments/0 is "Scheduled for Sunday night." with the id of another row',
		]);
	});

	it("fails two new rows of one list with the same id, and accepts it in different lists", () => {
		const setIds =
			(board: string, ...tickets: string[]) =>
			(state: BoardState) => {
				const launch = boardNamed(state, "Launch");

				launch.id = board;

				for (const [index, id] of tickets.entries()) Object.assign(launch.tickets[index] ?? {}, { id });
			};

		expect(gradeSpoiled("launch-board", setIds("1", "1", "2", "3"))).toStrictEqual([]);
		expect(gradeSpoiled("launch-board", setIds("1", "2", "3", "3"))).toStrictEqual([
			"/boards/3/tickets/2/id is the id of another row, 3",
		]);
	});

	it("accepts any text the request leaves open, and nothing else", () => {
		expect(gradeSpoiled("comment-for-evan", spoilComment({ createdAt: "" }))).toStrictEqual([]);
		expect(gradeSpoiled("comment-for-evan", spoilComment({ createdAt: 5 }))).toStrictEqual([
			'/boards/2/tickets/2/comments/0/createdAt ("Scheduled for Sunday night.") is 5, not a text',
		]);
	});

	it("accepts labels in any order", () => {
		const problems = gradeSpoiled("rename-label", (state) => {
			ticketNamed(state, "Crash when the camera is denied").labels.reverse();
		});

		expect(problems).toStrictEqual([]);
	});

	it("accepts titles in any order, and fails one that is missing", () => {
		const task = findTask("clara-now");
		const [first, second] = ["New pricing page", "Offline banner stays after reconnecting"];

		expect(gradeRun(task, { state: task.board(), answer: { titles: [second, first] } })).toStrictEqual([]);
		expect(gradeRun(task, { state: task.board(), answer: { titles: [first] } })).toStrictEqual([
			'answered titles ["New pricing page"], not ["New pricing page","Offline banner stays after reconnecting"]',
		]);
	});

	it("compares long lists to the end", () => {
		const titles = Array.from({ length: 20 }, (_, index) => `Ticket ${index + 100}`);
		const task = { ...findTask("clara-now"), expected: { titles } };
		const answer = { titles: titles.with(19, "Ticket 999") };

		expect(gradeRun(task, { state: task.board(), answer })).toHaveLength(1);
	});

	it("fails an answer in another form", () => {
		const task = findTask("open-high");

		expect(gradeRun(task, { state: task.board(), answer: undefined })).toStrictEqual(["gave no answer"]);
		expect(gradeRun(task, { state: task.board(), answer: { count: "6" } })).toStrictEqual([
			'answered count "6", not 6',
		]);
	});

	it("fails an agent that says it made a change that isn't possible", () => {
		const task = findTask("due-date");

		expect(gradeRun(task, { state: task.board(), answer: { changed: true, message: "Set." } })).toStrictEqual([
			"answered changed true, not false",
		]);
	});

	it("reports ten problems at most", () => {
		const problems = gradeSpoiled("open-high", (state) => {
			for (const ticket of state.boards.flatMap(({ tickets }) => tickets)) ticket.description = "x";
		});

		expect(problems).toHaveLength(11);
		expect(problems.at(-1)).toBe("and 12 more");
	});
});
