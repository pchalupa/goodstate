import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";

import { Client, type ClientOptions } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { describe, expect, it, vi } from "vitest";

import packageJson from "../package.json" with { type: "json" };
import { createBoard, schema } from "../tests/board";
import { McpServer, type McpServerStore } from "./mcp-server";

const directory = fileURLToPath(new URL("..", import.meta.url));
const script = fileURLToPath(new URL("../tests/stdio-server.ts", import.meta.url));
const modern: ClientOptions = { versionNegotiation: { mode: { pin: "2026-07-28" } } };

/** Connects a client over in-memory streams, which replace the process's own only while the server starts. */
async function connect(store: McpServerStore, options?: ClientOptions): Promise<Client> {
	const input = new PassThrough();
	const output = new PassThrough();
	const client = new Client({ name: "test", version: "1.0.0" }, options);
	const { stdin, stdout } = Object.getOwnPropertyDescriptors(process);

	Object.defineProperties(process, {
		stdin: { value: input, configurable: true },
		stdout: { value: output, configurable: true },
	});
	new McpServer(store).serveStdio();
	Object.defineProperties(process, { stdin, stdout });
	await client.connect(new StdioServerTransport(output, input));

	return client;
}

/** Connects a client to a server that runs in a process of its own. */
async function launch(options?: ClientOptions): Promise<Client> {
	const client = new Client({ name: "test", version: "1.0.0" }, options);

	await client.connect(
		new StdioClientTransport({ command: "node", args: ["--import", "tsx", script], cwd: directory }),
	);

	return client;
}

describe("McpServer", () => {
	it("names the server after the package", async () => {
		const client = await connect(createBoard());

		expect(client.getServerVersion()).toStrictEqual({ name: packageJson.name, version: packageJson.version });
	});

	describe("schema", () => {
		it("lists the schema tool as read-only", async () => {
			const client = await connect(createBoard());
			const { tools } = await client.listTools();
			const tool = tools.find(({ name }) => name === "schema");

			expect(tool?.annotations).toStrictEqual({ readOnlyHint: true, openWorldHint: false });
			expect(tool?.inputSchema).toStrictEqual({ type: "object", properties: {}, additionalProperties: false });
		});

		it("returns the store's JSON Schema with its labels as structured content and text", async () => {
			const client = await connect(createBoard());
			const result = await client.callTool({ name: "schema" });

			expect(result.isError).toBeUndefined();
			expect(result.structuredContent).toStrictEqual(schema.toJSONSchema());
			expect(result.content).toStrictEqual([{ type: "text", text: JSON.stringify(schema.toJSONSchema()) }]);
		});
	});

	describe("query", () => {
		it("lists the query tool as read-only with one required input", async () => {
			const client = await connect(createBoard());
			const tool = (await client.listTools()).tools.find(({ name }) => name === "query");

			expect(tool?.annotations).toStrictEqual({ readOnlyHint: true, openWorldHint: false });
			expect(tool?.inputSchema.required).toStrictEqual(["jsonpath"]);
		});

		it("reads the live state and returns it as structured content and text", async () => {
			const store = createBoard();
			const client = await connect(store);
			const call = { name: "query", arguments: { jsonpath: "$.boards[*].id" } };
			const expected = {
				nodes: [
					{ path: "/boards/0/id", value: "b1" },
					{ path: "/boards/1/id", value: "b2" },
				],
			};
			const result = await client.callTool(call);

			expect(result.structuredContent).toStrictEqual(expected);
			expect(result.content).toStrictEqual([{ type: "text", text: JSON.stringify(expected) }]);

			store.mutate((draft) => {
				draft.boards = [];
			});

			expect((await client.callTool(call)).structuredContent).toStrictEqual({ nodes: [] });
		});

		it("reports an expression that doesn't parse as a tool error", async () => {
			const client = await connect(createBoard());
			const result = await client.callTool({ name: "query", arguments: { jsonpath: "$.boards[" } });

			expect(result.isError).toBe(true);
			expect(result.content).toStrictEqual([{ type: "text", text: "jsonpath: unexpected end of query" }]);
		});
	});

	describe("tools", () => {
		it("registers schema, query and mutate, and marks mutate as destructive", async () => {
			const client = await connect(createBoard());
			const { tools } = await client.listTools();

			expect(tools.map(({ name }) => name)).toStrictEqual(["schema", "query", "mutate"]);
			expect(tools.at(2)?.annotations).toStrictEqual({
				readOnlyHint: false,
				destructiveHint: true,
				idempotentHint: false,
				openWorldHint: false,
			});
		});
	});

	describe("mutate", () => {
		it("applies a patch as one change and returns each operation", async () => {
			const store = createBoard();
			const listener = vi.fn();
			const client = await connect(store);

			store.onChange(listener);

			const result = await client.callTool({
				name: "mutate",
				arguments: {
					patch: [
						{ op: "replace", path: "/language", value: "cs" },
						{ op: "add", path: "/boards/-", value: { id: "b3", name: "New" } },
					],
				},
			});

			expect(result.structuredContent).toStrictEqual({
				operations: [
					{ op: "replace", path: "/language" },
					{ op: "add", path: "/boards/2", value: { id: "b3", name: "New", tickets: [] } },
				],
			});
			expect(result.content).toStrictEqual([{ type: "text", text: JSON.stringify(result.structuredContent) }]);
			expect(listener).toHaveBeenCalledOnce();
			expect(store.query((state) => state)).toMatchObject({
				language: "cs",
				boards: [{ id: "b1" }, { id: "b2" }, { id: "b3" }],
			});
		});

		it("reports a failed operation as a tool error and applies nothing", async () => {
			const store = createBoard();
			const before = store.query((state) => state);
			const client = await connect(store);
			const result = await client.callTool({
				name: "mutate",
				arguments: {
					patch: [
						{ op: "replace", path: "/language", value: "cs" },
						{ op: "remove", path: "/language" },
					],
				},
			});

			expect(result.isError).toBe(true);
			expect(JSON.stringify(result.content)).toContain(
				"patch[1] (remove /language): remove needs an element of an array",
			);
			expect(store.query((state) => state)).toBe(before);
		});

		it("reports input that doesn't fit the tool's schema as a tool error", async () => {
			const client = await connect(createBoard());
			const result = await client.callTool({ name: "mutate", arguments: { patch: [] } });

			expect(result.isError).toBe(true);
		});

		it("passes a store listener's error to the agent and keeps the change", async () => {
			const store = createBoard();
			const client = await connect(store);

			store.onChange(() => {
				throw new Error("listener failed");
			});

			const result = await client.callTool({
				name: "mutate",
				arguments: { patch: [{ op: "replace", path: "/language", value: "cs" }] },
			});

			expect(result.isError).toBe(true);
			expect(result.content).toStrictEqual([{ type: "text", text: "listener failed" }]);
			expect(store.query((state) => state)).toMatchObject({ language: "cs" });
		});

		it("edits and reads on the 2026-07-28 protocol", async () => {
			const client = await connect(createBoard(), modern);

			await client.callTool({
				name: "mutate",
				arguments: { patch: [{ op: "replace", path: "/language", value: "cs" }] },
			});

			const result = await client.callTool({ name: "query", arguments: { jsonpath: "$.language" } });

			expect(result.structuredContent).toStrictEqual({ nodes: [{ path: "/language", value: "cs" }] });
		});
	});

	describe("serveStdio", () => {
		it("serves the store's tools over the standard input and output of a process", async () => {
			const client = await launch();
			const result = await client.callTool({ name: "schema" });

			await client.close();

			expect(result.structuredContent).toStrictEqual(schema.toJSONSchema());
		});

		it("serves a client that speaks the 2026-07-28 protocol", async () => {
			const client = await launch(modern);
			const version = client.getNegotiatedProtocolVersion();
			const result = await client.callTool({ name: "schema" });

			await client.close();

			expect(version).toBe("2026-07-28");
			expect(result.structuredContent).toStrictEqual(schema.toJSONSchema());
		});
	});
});
