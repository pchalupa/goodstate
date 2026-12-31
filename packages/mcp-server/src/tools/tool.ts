import type { CallToolResult, StandardSchemaWithJSON } from "@modelcontextprotocol/server";

import type { McpServerStore } from "../mcp-server";

/** Hints that tell an MCP client how a tool behaves. */
interface ToolHints {
	readonly readOnlyHint: boolean;
	readonly destructiveHint?: boolean;
	readonly idempotentHint?: boolean;
	readonly openWorldHint: boolean;
}

/** Everything an agent sees of a tool before it calls it, apart from the tool's name. */
export interface ToolDefinition {
	readonly title: string;
	readonly description: string;
	readonly inputSchema: StandardSchemaWithJSON;
	readonly annotations: ToolHints;
}

/** Base class of the tools an agent can call on a store. */
export abstract class Tool {
	public abstract readonly name: string;
	public abstract readonly definition: ToolDefinition;

	protected readonly store: McpServerStore;

	constructor(store: McpServerStore) {
		this.store = store;
	}

	/** Answers one call, with the result as structured content and as the same JSON in a text block. */
	public call(input: unknown): CallToolResult {
		const result = this.run(input);

		return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
	}

	/** Returns the result of one call, or throws an error whose message is written for the agent. */
	protected abstract run(input: unknown): object;
}
