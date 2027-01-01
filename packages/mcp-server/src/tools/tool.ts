import type { CallToolResult, StandardSchemaWithJSON } from "@modelcontextprotocol/server";

interface ToolHints {
	readonly readOnlyHint: boolean;
	readonly destructiveHint?: boolean;
	readonly idempotentHint?: boolean;
	readonly openWorldHint: boolean;
}

export interface ToolDefinition {
	readonly title: string;
	readonly description: string;
	readonly inputSchema: StandardSchemaWithJSON;
	readonly annotations: ToolHints;
}

/** Each tool gets only the part of a store it needs. */
export abstract class Tool<Context = unknown> {
	public abstract readonly name: string;
	public abstract readonly definition: ToolDefinition;

	protected readonly context: Context;

	constructor(context: Context) {
		this.context = context;
	}

	/** The text block repeats the result for clients that don't read structured content. */
	public call(input: unknown): CallToolResult {
		const result = this.run(input);

		return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
	}

	protected abstract run(input: unknown): object;
}
