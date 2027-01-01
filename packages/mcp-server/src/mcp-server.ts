import type { Schema } from "@goodstate/schema";
import { McpServer as SdkMcpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";

import packageJson from "../package.json" with { type: "json" };
import { MutateTool } from "./tools/mutate-tool";
import { QueryTool } from "./tools/query-tool";
import { SchemaTool } from "./tools/schema-tool";
import type { Tool } from "./tools/tool";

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

	readonly #tools: readonly Tool[];

	/**
	 * Reads the store's schema, which the tools hand to agents as JSON Schema.
	 *
	 * @throws {ShapeUnsupportedError} When the schema has a shape that isn't one of the built-in shapes.
	 */
	constructor(store: McpServerStore) {
		const { schema } = store;

		this.#tools = [
			new SchemaTool({ schema }),
			new QueryTool({ query: (selector) => store.query(selector) }),
			new MutateTool({ schema, mutate: (recipe) => store.mutate(recipe) }),
		];
	}

	/**
	 * Serves one MCP client over the standard input and output of the process, which is how MCP clients run a local
	 * server.
	 *
	 * Call it once per process. The standard output belongs to the protocol from then on, so write logs to the standard
	 * error. A client ends the session by closing the standard input or, like Claude Code, by sending a signal. Handle
	 * both, because a connected sync engine keeps the process alive after the first, and the second ends it at once.
	 *
	 * @throws {Error} When the runtime has no standard input, as in a Worker or a browser.
	 *
	 * @example
	 * import { once } from "node:events";
	 *
	 * const connection = server.serveStdio();
	 *
	 * await Promise.race([once(process.stdin, "close"), once(process, "SIGINT"), once(process, "SIGTERM")]);
	 * await sync.flush();
	 * sync.dispose();
	 * await connection.close();
	 */
	public serveStdio(): McpServerConnection {
		return serveStdio(() => this.#createSdkServer());
	}

	/** Creates the SDK server that carries the store's tools over one connection. */
	#createSdkServer(): SdkMcpServer {
		const server = new SdkMcpServer(McpServer.#identity);

		for (const tool of this.#tools) server.registerTool(tool.name, tool.definition, (input) => tool.call(input));

		return server;
	}
}
