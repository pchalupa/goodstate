import { array, enumeration, type Infer, number, object, Schema, string } from "@goodstate/schema";

/** A ticket status of the next schema, which adds `review`. */
export type Status = Infer<typeof status>;

/** A ticket priority of the next schema. */
export type Priority = Infer<typeof priority>;

/** A language of the next schema. */
export type Language = Infer<typeof language>;

/** A ticket of the next schema, which adds `estimate`. */
export type Ticket = Infer<typeof ticket>;

/** A ticket comment of the next schema. */
export type Comment = Infer<typeof comment>;

/** A ticket link of the next schema. */
export type Link = Infer<typeof link>;

/** A board of the next schema. */
export type Board = Infer<typeof board>;

/** The ticket statuses of the next schema, which adds `review`. */
export const status = enumeration("backlog", "todo", "in-progress", "review", "done");

/** The ticket priorities of the next schema. */
export const priority = enumeration("low", "medium", "high");

/** The languages of the next schema. */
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
	estimate: number(),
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

/** The next schema: the example schema plus a `review` status and a ticket `estimate`, built into `.builds/next`. */
export const schema = new Schema({
	users: array(user).describe("List of users"),
	boards: array(board).describe("List of boards"),
	language,
});
