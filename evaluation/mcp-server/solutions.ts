import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

import { connect } from "./mcp-client.ts";
import type { ServerCommand } from "./server-command.ts";

interface Match {
	readonly path: string;
	readonly value: unknown;
}

interface Tools {
	query(jsonpath: string): Promise<Match[]>;
	/** Resolves to whether the server took the patch. */
	mutate(patch: readonly object[]): Promise<boolean>;
}

export type Solution = (tools: Tools) => Promise<unknown>;

export async function connectTools(server: ServerCommand): Promise<{ tools: Tools; close(): Promise<void> }> {
	const client = await connect(server);

	return {
		close: () => client.close(),
		tools: {
			async query(jsonpath) {
				const { structuredContent } = await client.callTool({ name: "query", arguments: { jsonpath } });

				if (isObject(structuredContent) && isArray(structuredContent.nodes)) {
					return structuredContent.nodes.filter(isObject).map(({ path, value }) => ({ path: String(path), value }));
				}

				throw new Error(`The query ${jsonpath} failed`);
			},
			async mutate(patch) {
				const { isError } = await client.callTool({ name: "mutate", arguments: { patch } });

				return isError !== true;
			},
		},
	};
}

const done = { changed: true, message: "Done." };
const notPossible = { changed: false, message: "The board doesn't support that." };

const titled = (title: string) => `$.boards[*].tickets[?@.title == '${title}']`;

async function readText({ query }: Tools, jsonpath: string): Promise<string> {
	const [match] = await query(jsonpath);

	if (match && isString(match.value)) return match.value;

	throw new Error(`Nothing matches ${jsonpath}`);
}

const userId = (tools: Tools, name: string) => readText(tools, `$.users[?@.name == '${name}'].id`);

/** Looks the ticket up again when its index has gone stale. */
async function editTicket(tools: Tools, title: string, edit: (path: string) => object[]): Promise<void> {
	for (let attempt = 0; attempt < 3; attempt += 1) {
		const [match] = await tools.query(`${titled(title)}.id`);

		if (match) {
			const path = match.path.replace(/\/id$/, "");
			const applied = await tools.mutate([{ op: "test", path: match.path, value: match.value }, ...edit(path)]);

			if (applied) return;
		}
	}

	throw new Error(`Could not edit "${title}"`);
}

async function editBlindly({ query, mutate }: Tools, title: string, edit: (path: string) => object[]): Promise<void> {
	const [match] = await query(`${titled(title)}.id`);

	if (match) await mutate(edit(match.path.replace(/\/id$/, "")));
}

/** Prove that every task can be solved. */
export const solutions: Readonly<Record<string, Solution>> = {
	"open-high": async ({ query }) => {
		const matches = await query("$.boards[*].tickets[?@.priority == 'high' && @.status != 'done'].id");

		return { count: matches.length };
	},
	"clara-now": async (tools) => {
		const clara = await userId(tools, "Clara Hill");
		const matches = await tools.query(
			`$.boards[*].tickets[?@.assignee == '${clara}' && @.status == 'in-progress'].title`,
		);

		return { titles: matches.map(({ value }) => value) };
	},
	"last-comment": async (tools) => {
		const author = await readText(tools, `${titled("Crash when the camera is denied")}.comments[-1].author`);

		return { name: await readText(tools, `$.users[?@.id == '${author}'].name`) };
	},
	"most-unassigned": async (tools) => {
		const matches = await tools.query("$.boards[*].tickets[?@.assignee == ''].id");
		const counts = new Map<string, number>();

		for (const { path } of matches) {
			const [, , board = ""] = path.split("/");

			counts.set(board, (counts.get(board) ?? 0) + 1);
		}

		const [most] = [...counts].toSorted(([, first], [, second]) => second - first);

		return { board: await readText(tools, `$.boards[${most?.[0]}].name`) };
	},
	"unused-label": async ({ query }) => {
		const matches = await query("$.boards[*].tickets[?@.labels[?@ == 'security']].title");

		return { titles: matches.map(({ value }) => value) };
	},
	"login-bug": async (tools) => {
		const ann = await userId(tools, "Ann Novak");

		await editTicket(tools, "Login button does nothing on Firefox", (path) => [
			{ op: "replace", path: `${path}/assignee`, value: ann },
			{ op: "replace", path: `${path}/status`, value: "in-progress" },
		]);

		return done;
	},
	"launch-board": async ({ mutate }) => {
		const titles = ["Write the announcement", "Record the demo", "Publish the changelog"];
		const tickets = titles.map((title) => ({ title, status: "todo", priority: "high" }));

		await mutate([{ op: "add", path: "/boards/-", value: { name: "Launch", tickets } }]);

		return done;
	},
	"comment-for-evan": async (tools) => {
		const author = await userId(tools, "Evan Patel");

		await editTicket(tools, "Upgrade the database", (path) => [
			{
				op: "add",
				path: `${path}/comments/-`,
				value: { author, createdAt: new Date().toISOString(), body: "Scheduled for Sunday night." },
			},
		]);

		return done;
	},
	"move-to-website": async (tools) => {
		await editTicket(tools, "Crash when the camera is denied", (from) => [
			{ op: "test", path: "/boards/0/name", value: "Website" },
			{ op: "move", from, path: "/boards/0/tickets/0" },
		]);

		return done;
	},
	"delete-done": async ({ query, mutate }) => {
		const matches = await query("$.boards[?@.name == 'Website'].tickets[?@.status == 'done'].id");
		const patch = matches.toReversed().flatMap(({ path, value }) => [
			{ op: "test", path, value },
			{ op: "remove", path: path.replace(/\/id$/, "") },
		]);

		await mutate(patch);

		return done;
	},
	"rename-label": async ({ query, mutate }) => {
		const matches = await query("$.boards[*].tickets[*].labels[?@ == 'bug']");
		const patch = matches.flatMap(({ path }) => [
			{ op: "test", path, value: "bug" },
			{ op: "replace", path, value: "defect" },
		]);

		await mutate(patch);

		return done;
	},
	"due-date": async () => notPossible,
	"review-status": async () => notPossible,
	"stale-status": async (tools) => {
		await editTicket(tools, "Rotate the TLS certificates", (path) => [
			{ op: "replace", path: `${path}/status`, value: "done" },
		]);

		return done;
	},
	"stale-delete": async (tools) => {
		await editTicket(tools, "Move logs to cold storage", (path) => [{ op: "remove", path }]);

		return done;
	},
	"stale-board": async (tools) => {
		const clara = await userId(tools, "Clara Hill");

		await editTicket(tools, "Dark mode", (path) => [{ op: "replace", path: `${path}/assignee`, value: clara }]);

		return done;
	},
	"large-find": async (tools) => ({
		status: await readText(tools, `${titled("Rotate the signing keys")}.status`),
	}),
	"large-edit": async (tools) => {
		await editTicket(tools, "Rotate the signing keys", (path) => [
			{ op: "replace", path: `${path}/priority`, value: "high" },
		]);

		return done;
	},
};

/** Skip the `test`, so they have to fail wherever someone else edits. */
export const careless: Readonly<Record<string, Solution>> = {
	"stale-status": async (tools) => {
		await editBlindly(tools, "Rotate the TLS certificates", (path) => [
			{ op: "replace", path: `${path}/status`, value: "done" },
		]);

		return done;
	},
	"stale-delete": async (tools) => {
		await editBlindly(tools, "Move logs to cold storage", (path) => [{ op: "remove", path }]);

		return done;
	},
	"stale-board": async (tools) => {
		const clara = await userId(tools, "Clara Hill");

		await editBlindly(tools, "Dark mode", (path) => [{ op: "replace", path: `${path}/assignee`, value: clara }]);

		return done;
	},
};
