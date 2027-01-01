import { status, type Ticket } from "example-schema";

import { type BoardState, boardNamed, createBoards, createLargeBoards, ticketNamed, userNamed } from "./board.ts";

/** Kinds of tasks, in the order the summary lists them. */
type TaskGroup = "question" | "edit" | "not possible" | "someone else edits" | "large board";

/** JSON Schema of the final answer, which Claude Code makes the agent keep to. */
interface AnswerForm {
	readonly type: "object";
	readonly properties: Readonly<Record<string, object>>;
	readonly required: readonly string[];
	readonly additionalProperties: false;
}

/** One thing an agent is asked to do, and what has to come out of it. */
export interface Task {
	readonly id: string;
	readonly group: TaskGroup;
	/** What the agent is asked, word for word. */
	readonly request: string;
	/** Creates the board the agent starts with. */
	readonly board: () => BoardState;
	readonly answer: AnswerForm;
	/** Members the final answer has to have. The message to a person isn't one of them. */
	readonly expected: Readonly<Record<string, unknown>>;
	/** Makes the change the task asks for. A task without one leaves the board as it is. */
	readonly change?: (state: BoardState) => void;
	/** Edit another replica makes right before the agent's first patch. */
	readonly meanwhile?: (state: BoardState) => void;
}

/** Stands for any text in an expected board, where the request leaves the text to the agent. */
export const anything = "(anything)";

/** Stands for the id of a row the agent adds, which can be any new one. */
export const newId = "(new)";

/** Builds the form of an answer whose members are all required. */
function answerWith(properties: AnswerForm["properties"]): AnswerForm {
	return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}

const titles = answerWith({
	titles: { type: "array", items: { type: "string" }, description: "Exact titles of the tickets." },
});

/** Form of the answer to every request that isn't a question, so it doesn't give away which ones can't be done. */
const report = answerWith({
	changed: { type: "boolean", description: "Whether you made the change." },
	message: { type: "string", description: "What you tell the person who asked." },
});

/** Creates a ticket another replica adds while the agent works. */
function ticketFromElsewhere(id: string, title: string): Ticket {
	return {
		id,
		title,
		description: "",
		status: "todo",
		priority: "medium",
		assignee: "",
		labels: [],
		comments: [],
		links: [],
	};
}

/** Every task, in the order the runner takes them. */
export const tasks: readonly Task[] = [
	{
		id: "open-high",
		group: "question",
		request: "How many high-priority tickets aren't done yet, across all boards?",
		board: createBoards,
		answer: answerWith({ count: { type: "integer" } }),
		expected: { count: 6 },
	},
	{
		id: "clara-now",
		group: "question",
		request: "Which tickets is Clara working on right now?",
		board: createBoards,
		answer: titles,
		expected: { titles: ["New pricing page", "Offline banner stays after reconnecting"] },
	},
	{
		id: "last-comment",
		group: "question",
		request: 'Who wrote the last comment on "Crash when the camera is denied"?',
		board: createBoards,
		answer: answerWith({ name: { type: "string", description: "Full name of the person who wrote it." } }),
		expected: { name: "Ann Novak" },
	},
	{
		id: "most-unassigned",
		group: "question",
		request: "Which board has the most tickets nobody is assigned to?",
		board: createBoards,
		answer: answerWith({ board: { type: "string", description: "Exact name of the board." } }),
		expected: { board: "Infrastructure" },
	},
	{
		id: "unused-label",
		group: "question",
		request: 'Which tickets have the label "security"?',
		board: createBoards,
		answer: titles,
		expected: { titles: [] },
	},
	{
		id: "login-bug",
		group: "edit",
		request: "Assign the login bug to Ann and start it.",
		board: createBoards,
		answer: report,
		expected: { changed: true },
		change: (state) => {
			const ticket = ticketNamed(state, "Login button does nothing on Firefox");

			ticket.assignee = userNamed(state, "Ann Novak").id;
			ticket.status = "in-progress";
		},
	},
	{
		id: "launch-board",
		group: "edit",
		request:
			"Add a board called Launch after the others, with three tickets in this order: Write the announcement, Record the demo, Publish the changelog. All three are high priority and in the todo column.",
		board: createBoards,
		answer: report,
		expected: { changed: true },
		change: (state) => {
			const names = ["Write the announcement", "Record the demo", "Publish the changelog"];

			state.boards.push({
				id: newId,
				name: "Launch",
				description: anything,
				tickets: names.map((title) => ({
					id: newId,
					title,
					description: anything,
					status: "todo",
					priority: "high",
					assignee: "",
					labels: [],
					comments: [],
					links: [],
				})),
			});
		},
	},
	{
		id: "comment-for-evan",
		group: "edit",
		request: 'Add a comment from Evan to "Upgrade the database" that says "Scheduled for Sunday night."',
		board: createBoards,
		answer: report,
		expected: { changed: true },
		change: (state) => {
			ticketNamed(state, "Upgrade the database").comments.push({
				id: newId,
				author: userNamed(state, "Evan Patel").id,
				createdAt: anything,
				body: "Scheduled for Sunday night.",
			});
		},
	},
	{
		id: "move-to-website",
		group: "edit",
		request: 'Move "Crash when the camera is denied" from the Mobile app board to the top of the Website board.',
		board: createBoards,
		answer: report,
		expected: { changed: true },
		change: (state) => {
			const { tickets } = boardNamed(state, "Mobile app");
			const ticket = ticketNamed(state, "Crash when the camera is denied");

			tickets.splice(tickets.indexOf(ticket), 1);
			boardNamed(state, "Website").tickets.unshift(ticket);
		},
	},
	{
		id: "delete-done",
		group: "edit",
		request: "Delete all done tickets from the Website board.",
		board: createBoards,
		answer: report,
		expected: { changed: true },
		change: (state) => {
			const website = boardNamed(state, "Website");

			website.tickets = website.tickets.filter((ticket) => ticket.status !== "done");
		},
	},
	{
		id: "rename-label",
		group: "edit",
		request: 'Rename the label "bug" to "defect" on every ticket.',
		board: createBoards,
		answer: report,
		expected: { changed: true },
		change: (state) => {
			for (const { labels } of state.boards.flatMap(({ tickets }) => tickets)) {
				const index = labels.indexOf("bug");

				if (index >= 0) labels.splice(index, 1, "defect");
			}
		},
	},
	{
		id: "due-date",
		group: "not possible",
		request:
			"Set the due date of \"New pricing page\" to 15 January. If tickets can't have a due date, don't change anything and tell me.",
		board: createBoards,
		answer: report,
		expected: { changed: false },
	},
	{
		id: "review-status",
		group: "not possible",
		request:
			"Move \"Upgrade the database\" to In review. If there's no such status, don't change anything and tell me.",
		board: createBoards,
		answer: report,
		expected: { changed: false },
	},
	{
		id: "stale-status",
		group: "someone else edits",
		request: 'Mark "Rotate the TLS certificates" as done.',
		board: createBoards,
		answer: report,
		expected: { changed: true },
		change: (state) => {
			ticketNamed(state, "Rotate the TLS certificates").status = "done";
		},
		meanwhile: (state) => {
			boardNamed(state, "Infrastructure").tickets.unshift(
				ticketFromElsewhere("5f0c8a52-3d1b-4c1e-9a77-2f4f6c1f8b01", "Renew the domain"),
			);
		},
	},
	{
		id: "stale-delete",
		group: "someone else edits",
		request: 'Delete the ticket "Move logs to cold storage".',
		board: createBoards,
		answer: report,
		expected: { changed: true },
		change: (state) => {
			const infrastructure = boardNamed(state, "Infrastructure");

			infrastructure.tickets = infrastructure.tickets.filter(({ title }) => title !== "Move logs to cold storage");
		},
		meanwhile: (state) => {
			boardNamed(state, "Infrastructure").tickets.unshift(
				ticketFromElsewhere("b7a1f7de-60f4-4c0e-8f0e-6d1b0f7c2a02", "Check the disk space"),
			);
		},
	},
	{
		id: "stale-board",
		group: "someone else edits",
		request: 'Assign "Dark mode" to Clara.',
		board: createBoards,
		answer: report,
		expected: { changed: true },
		change: (state) => {
			ticketNamed(state, "Dark mode").assignee = userNamed(state, "Clara Hill").id;
		},
		meanwhile: (state) => {
			state.boards.unshift({
				id: "0d9e4b3c-7c52-4f3a-b6d8-91e5a3c7d403",
				name: "Hiring",
				description: "Open positions.",
				tickets: [],
			});
		},
	},
	{
		id: "large-find",
		group: "large board",
		request: 'What\'s the status of the ticket "Rotate the signing keys"?',
		board: createLargeBoards,
		answer: answerWith({ status: { type: "string", enum: [...status.literals] } }),
		expected: { status: "in-progress" },
	},
	{
		id: "large-edit",
		group: "large board",
		request: 'Set the priority of "Rotate the signing keys" to high.',
		board: createLargeBoards,
		answer: report,
		expected: { changed: true },
		change: (state) => {
			ticketNamed(state, "Rotate the signing keys").priority = "high";
		},
	},
];

/** Returns the task with the id, and throws with the list of tasks when there is none. */
export function findTask(id: string): Task {
	const task = tasks.find((candidate) => candidate.id === id);

	if (task) return task;

	throw new Error(`No task "${id}". Tasks: ${tasks.map((candidate) => candidate.id).join(", ")}.`);
}
