import type { Schema } from "@goodstate/schema";
import { McpServer as SdkMcpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";

import packageJson from "../package.json" with { type: "json" };
import { MutateTool } from "./tools/mutate-tool";
import { QueryTool } from "./tools/query-tool";
import { SchemaTool } from "./tools/schema-tool";
import type { Tool } from "./tools/tool";

/**
 * What `McpServer` needs of a store. A Goodstate `Store` fits.
 *
 * @example
 * import { McpServer, type McpServerStore } from "@goodstate/mcp-server";
 *
 * const serve = (store: McpServerStore) => new McpServer(store).serveStdio();
 */
export interface McpServerStore {
	/** Agents read it, and edits are checked against it. */
	readonly schema: Schema;
	/** Pass the current state as JSON data. */
	query<Result>(selector: (state: unknown) => Result): Result;
	/** Commit the draft edits as one change before returning. If `recipe` throws, discard them and rethrow. */
	mutate(recipe: (draft: unknown) => void): void;
}

/**
 * Returned by `serveStdio()` to end the session from the server's side.
 *
 * @example
 * import { McpServer, type McpServerConnection } from "@goodstate/mcp-server";
 *
 * const connection: McpServerConnection = new McpServer(store).serveStdio();
 *
 * await connection.close();
 */
export interface McpServerConnection {
	/** Stops reading the standard input. The store and its sync engines keep running. */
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
	 * Reads the schema once. Label it with `entitle()` and `describe()` first, because agents see those labels.
	 *
	 * @throws {ShapeUnsupportedError} For a custom shape.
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
	 * Serves one client over stdin and stdout. Log to stderr, because stdout carries the protocol.
	 *
	 * Call it once per process. Clients end the session by closing stdin or with a signal, so wait for either.
	 *
	 * @throws {Error} Without a standard input, as in a Worker or a browser.
	 *
	 * @example
	 * import { once } from "node:events";
	 *
	 * const connection = server.serveStdio();
	 * await Promise.race([once(process.stdin, "close"), once(process, "SIGINT"), once(process, "SIGTERM")]);
	 *
	 * try {
	 * 	await sync.flush();
	 * } finally {
	 * 	sync.dispose();
	 * 	await connection.close();
	 * }
	 */
	public serveStdio(): McpServerConnection {
		return serveStdio(() => this.#createSdkServer());
	}

	#createSdkServer(): SdkMcpServer {
		const server = new SdkMcpServer(McpServer.#identity);

		for (const tool of this.#tools) server.registerTool(tool.name, tool.definition, (input) => tool.call(input));

		return server;
	}
}
