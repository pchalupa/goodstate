import { array, enumeration, type Infer, number, object, Schema, string } from "@goodstate/schema";

/** Workflow stage of a ticket, which picks the board column it shows in. */
export type Status = Infer<typeof status>;

/** Urgency of a ticket. */
export type Priority = Infer<typeof priority>;

/** Interface language the app is shown in, synced with the rest of the state. */
export type Language = Infer<typeof language>;

/** Ticket on a board, with its comments and links. */
export type Ticket = Infer<typeof ticket>;

/** Comment on a ticket. */
export type Comment = Infer<typeof comment>;

/** Link attached to a ticket, such as a PR, a commit or a document. */
export type Link = Infer<typeof link>;

/** Board and the tickets on it. */
export type Board = Infer<typeof board>;

/** Shape of a ticket's status, whose literals are the board columns in order. */
export const status = enumeration("backlog", "todo", "in-progress", "done");

/** Shape of a ticket's priority, whose literals run from lowest to highest. */
export const priority = enumeration("low", "medium", "high");

/** Shape of the interface language, whose literals are the languages the app is translated into. */
export const language = enumeration("en", "cs");

const passkey = object({
	credentialId: string(),
	publicKey: string(),
	algorithm: number(),
})
	.entitle("passkey")
	.describe("Holds the public part of a user's passkey.");

const user = object({
	id: string(),
	name: string().describe("User name"),
	passkeys: array(passkey),
})
	.entitle("user")
	.describe("Holds a registered user and their passkeys.");

const comment = object({
	id: string(),
	author: string().describe("User id of the author."),
	createdAt: string(),
	body: string(),
})
	.entitle("comment")
	.describe("A ticket comment.");

const link = object({
	id: string(),
	url: string(),
	title: string().describe("Short name shown instead of the URL."),
})
	.entitle("link")
	.describe("A link attached to a ticket, such as a PR, a commit or a document.");

const ticket = object({
	id: string(),
	title: string().describe("Ticket description."),
	description: string(),
	status,
	priority,
	assignee: string().describe("User id of the assignee."),
	labels: array(string()).describe("Label names."),
	comments: array(comment),
	links: array(link),
})
	.entitle("ticket")
	.describe("Holds information about a ticket.");

const board = object({
	id: string(),
	name: string(),
	description: string(),
	tickets: array(ticket).describe("Tickets on the board."),
})
	.entitle("board")
	.describe("A board and the tickets on it.");

/** Schema of the kanban board state that every example syncs: users, boards and the interface language. */
export const schema = new Schema({
	users: array(user).describe("List of users"),
	boards: array(board).describe("List of boards"),
	language,
});
