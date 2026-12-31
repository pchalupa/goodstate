import type { Schema } from "@goodstate/schema";
import { type CallToolResult, McpServer as SdkMcpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";

import packageJson from "../package.json" with { type: "json" };
import { type AppliedOperation, applyPatch, parsePatch } from "./patch";
import { parseQuery, runQuery } from "./query";
import { mutateTool, queryTool, schemaTool } from "./tool-definitions";

/**
 * The part of a store an MCP server reads and edits.
 *
 * @example
 * import { McpServer, type McpServerStore } from "@goodstate/mcp-server";
 *
 * const serve = (store: McpServerStore) => new McpServer(store).serveStdio();
 */
export interface McpServerStore {
	/** Schema the `schema` tool returns, and the one every path and value an agent sends is checked against. */
	readonly schema: Schema;
	/** Runs `selector` once on a snapshot of the current state and returns its result. */
	query<Result>(selector: (state: unknown) => Result): Result;
	/** Applies the edits `recipe` makes to a draft of the state as one change, or nothing when `recipe` throws. */
	mutate(recipe: (draft: unknown) => void): void;
}

/**
 * A connection between an MCP server and the client it serves.
 *
 * @example
 * import { McpServer, type McpServerConnection } from "@goodstate/mcp-server";
 *
 * const connection: McpServerConnection = new McpServer(store).serveStdio();
 *
 * await connection.close();
 */
export interface McpServerConnection {
	/** Ends the connection and stops reading what the client sends. */
	close(): Promise<void>;
}

/**
 * Model Context Protocol server that gives AI agents tools to read and edit a store.
 *
 * An agent's edit is a change like any other, so sync engines attached to the store send it to the other replicas.
 *
 * @example
 * import { McpServer } from "@goodstate/mcp-server";
 *
 * const server = new McpServer(store);
 *
 * server.serveStdio();
 */
export class McpServer {
	static #identity = { name: packageJson.name, version: packageJson.version };

	readonly #store: McpServerStore;
	readonly #document: ReturnType<Schema["toJSONSchema"]>;

	/**
	 * Reads the store's schema, which the tools hand to agents as JSON Schema.
	 *
	 * @throws {ShapeUnsupportedError} When the schema has a shape that isn't one of the built-in shapes.
	 */
	constructor(store: McpServerStore) {
		this.#store = store;
		this.#document = store.schema.toJSONSchema();
	}

	/**
	 * Serves one MCP client over the standard input and output of the process, which is how MCP clients run a local
	 * server.
	 *
	 * Call it once per process. The standard output belongs to the protocol from then on, so write logs to the standard
	 * error. The connection ends when the client closes the standard input, and the process ends once nothing else, such
	 * as a connected sync engine, keeps it alive.
	 *
	 * @throws {Error} When the runtime has no standard input, as in a Worker or a browser.
	 *
	 * @example
	 * server.serveStdio();
	 *
	 * process.stdin.once("close", () => sync.dispose());
	 */
	public serveStdio(): McpServerConnection {
		return serveStdio(() => this.#createSdkServer());
	}

	/** Creates the SDK server that carries the store's tools over one connection. */
	#createSdkServer(): SdkMcpServer {
		const server = new SdkMcpServer(McpServer.#identity);

		server.registerTool("schema", schemaTool, () => this.#schema());
		server.registerTool("query", queryTool, (input) => this.#query(input));
		server.registerTool("mutate", mutateTool, (input) => this.#mutate(input));

		return server;
	}

	/** Returns the store's JSON Schema for a `schema` call. */
	#schema(): CallToolResult {
		return { content: [{ type: "text", text: JSON.stringify(this.#document) }], structuredContent: this.#document };
	}

	/** Reads what a `query` call asks for from the current state. */
	#query(input: unknown): CallToolResult {
		const jsonpath = parseQuery(input);
		const result = this.#store.query((state) => runQuery(state, jsonpath));

		return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
	}

	/** Applies the patch of a `mutate` call as one change, and returns what each operation did. */
	#mutate(input: unknown): CallToolResult {
		const patch = parsePatch(input);
		let applied: AppliedOperation[] = [];

		this.#store.mutate((draft) => {
			applied = applyPatch(this.#store.schema, draft, patch);
		});

		const result = { operations: applied };

		return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
	}
}
