import { type Board, type Comment, type Link, priority, status, type Ticket } from "example-schema";

import type { BoardState } from "../harness/app/kanban.ts";
import { createId, createRandom, pick } from "../harness/scenario/seed.ts";

export type { BoardState } from "../harness/app/kanban.ts";

type User = BoardState["users"][number];

/** Returns the row the predicate finds, and throws when there is none. */
function find<Row>(rows: readonly Row[], what: string, predicate: (row: Row) => boolean): Row {
	const row = rows.find(predicate);

	if (row) return row;

	throw new Error(`The board has no ${what}`);
}

/** Returns the user with the name. */
export function userNamed(state: BoardState, name: string): User {
	return find(state.users, `user "${name}"`, (user) => user.name === name);
}

/** Returns the board with the name. */
export function boardNamed(state: BoardState, name: string): Board {
	return find(state.boards, `board "${name}"`, (board) => board.name === name);
}

/** Returns the ticket with the title, whatever board it's on. */
export function ticketNamed(state: BoardState, title: string): Ticket {
	const tickets = state.boards.flatMap((board) => board.tickets);

	return find(tickets, `ticket "${title}"`, (ticket) => ticket.title === title);
}

/** Creates the four users and three boards most tasks start with, the same on every call. */
export function createBoards(): BoardState {
	const random = createRandom(2026);
	const user = (name: string): User => ({ id: createId(random), name, passkeys: [] });
	const comment = (author: User, createdAt: string, body: string): Comment => ({
		id: createId(random),
		author: author.id,
		createdAt,
		body,
	});
	const link = (title: string, url: string): Link => ({ id: createId(random), url, title });
	const board = (name: string, description: string, tickets: Ticket[]): Board => ({
		id: createId(random),
		name,
		description,
		tickets,
	});
	const ticket = (title: string, fields: Partial<Ticket>): Ticket => ({
		id: createId(random),
		title,
		description: "",
		status: "backlog",
		priority: "low",
		assignee: "",
		labels: [],
		comments: [],
		links: [],
		...fields,
	});
	const ann = user("Ann Novak");
	const ben = user("Ben Carter");
	const clara = user("Clara Hill");
	const evan = user("Evan Patel");
	const website = board("Website", "The public website and the sign-in page.", [
		ticket("New pricing page", {
			description: "Three plans side by side, with a switch between monthly and yearly prices.",
			status: "in-progress",
			priority: "high",
			assignee: clara.id,
			labels: ["design", "marketing"],
			comments: [
				comment(ann, "2026-12-14T09:12:00.000Z", "Can we show yearly prices first?"),
				comment(clara, "2026-12-14T10:40:00.000Z", "Yes, the switch starts on yearly now."),
			],
			links: [link("Design", "https://example.com/design/pricing"), link("Texts", "https://example.com/texts/pricing")],
		}),
		ticket("Login button does nothing on Firefox", {
			description: "Clicking Log in has no effect in Firefox. Chrome and Safari are fine.",
			status: "todo",
			priority: "high",
			labels: ["bug"],
			comments: [comment(evan, "2026-12-16T15:03:00.000Z", "The click handler never runs.")],
		}),
		ticket("Old banner experiment", { status: "done", assignee: ben.id, labels: ["experiment"] }),
		ticket("Update the privacy page", {
			description: "Legal sent new wording for the cookies section.",
			status: "todo",
			priority: "medium",
			assignee: ann.id,
			labels: ["legal"],
		}),
		ticket("Broken image on the about page", {
			status: "done",
			priority: "high",
			assignee: ben.id,
			labels: ["bug"],
		}),
		ticket("Fix the flaky login test", {
			description: "Fails about once in twenty runs.",
			labels: ["tests"],
		}),
		ticket("Compress the hero video", { status: "done", assignee: clara.id, labels: ["performance"] }),
		ticket("Add a cookie banner", {
			status: "in-progress",
			priority: "medium",
			assignee: ben.id,
			labels: ["legal"],
		}),
	]);
	const mobile = board("Mobile app", "The iOS and Android app.", [
		ticket("Push notifications arrive twice", {
			status: "todo",
			priority: "high",
			assignee: ben.id,
			labels: ["bug"],
		}),
		ticket("Dark mode", { priority: "medium", labels: ["design"] }),
		ticket("Crash when the camera is denied", {
			description: "The app closes when the user refuses camera access.",
			status: "in-progress",
			priority: "high",
			assignee: evan.id,
			labels: ["bug", "crash"],
			comments: [
				comment(ben, "2026-12-15T08:20:00.000Z", "Happens on Android only."),
				comment(evan, "2026-12-15T13:45:00.000Z", "Reproduced. The permission callback never runs."),
				comment(ann, "2026-12-17T11:05:00.000Z", "Please get this into the next release."),
			],
			links: [link("Crash report", "https://example.com/crashes/4821")],
		}),
		ticket("Shorten the onboarding", {
			status: "todo",
			priority: "medium",
			assignee: clara.id,
			labels: ["design"],
		}),
		ticket("Support landscape on tablets", {}),
		ticket("Translate the settings screen to Czech", {
			status: "done",
			assignee: ann.id,
			labels: ["translation"],
		}),
		ticket("Offline banner stays after reconnecting", {
			status: "in-progress",
			priority: "medium",
			assignee: clara.id,
			labels: ["bug"],
		}),
	]);
	const infrastructure = board("Infrastructure", "Servers, backups and monitoring.", [
		ticket("Nightly backup fails on Sundays", {
			status: "in-progress",
			priority: "high",
			assignee: ann.id,
			labels: ["bug", "backup"],
		}),
		ticket("Rotate the TLS certificates", {
			description: "The current ones expire at the end of January.",
			status: "todo",
			priority: "high",
			assignee: evan.id,
			labels: ["operations"],
		}),
		ticket("Upgrade the database", {
			description: "Two minor versions behind. Needs about ten minutes of downtime.",
			status: "todo",
			priority: "medium",
			labels: ["operations", "database"],
		}),
		ticket("Alert when a queue grows", { labels: ["monitoring"] }),
		ticket("Move logs to cold storage", { labels: ["operations"] }),
		ticket("Remove the old staging server", {
			status: "done",
			priority: "medium",
			assignee: evan.id,
			labels: ["operations"],
		}),
		ticket("Document the deploy steps", { status: "todo", assignee: ben.id, labels: ["docs"] }),
	]);

	return { users: [ann, ben, clara, evan], boards: [website, mobile, infrastructure], language: "en" };
}

const subjects = [
	"Invoice shows the wrong address",
	"Export stops after a hundred rows",
	"Password reset email never arrives",
	"Search ignores accents",
	"Report opens in the wrong time zone",
	"Avatar upload fails for large photos",
	"Two accounts with the same email",
	"Link in the welcome email is broken",
];

/** Creates the boards of {@link createBoards} and one more with 2,000 tickets, the same on every call. */
export function createLargeBoards(): BoardState {
	const state = createBoards();
	const random = createRandom(2027);
	const tickets = Array.from({ length: 2_000 }, (_, index): Ticket => {
		const number = 10_000 + index;

		return {
			id: createId(random),
			title: `${pick(subjects, random)} (${number})`,
			description: `Reported by a customer. The full conversation is in the support inbox under ${number}.`,
			status: pick(status.literals, random),
			priority: pick(priority.literals, random),
			assignee: pick(["", ...state.users.map(({ id }) => id)], random),
			labels: ["support"],
			comments: [],
			links: [],
		};
	});

	tickets.splice(1_373, 1, {
		id: createId(random),
		title: "Rotate the signing keys",
		description: "Customers verify our webhooks with these keys, so announce the change a week ahead.",
		status: "in-progress",
		priority: "medium",
		assignee: userNamed(state, "Evan Patel").id,
		labels: ["support"],
		comments: [],
		links: [],
	});
	state.boards.push({ id: createId(random), name: "Support", description: "Requests from customers.", tickets });

	return state;
}
