import type { Schema } from "@goodstate/schema";
import { fromJsonSchema } from "@modelcontextprotocol/server";

import { Tool, type ToolDefinition } from "./tool";

/** What the `schema` tool needs of a store. */
interface SchemaContext {
	readonly schema: Schema;
}

/** Tool that returns the schema of the state. */
export class SchemaTool extends Tool<SchemaContext> {
	public override readonly name = "schema";
	public override readonly definition: ToolDefinition = {
		title: "Read the schema",
		description:
			"Returns the JSON Schema of the state: every root, its type, and the titles and descriptions its developers wrote. Call it first: every path the other tools take follows this schema.",
		inputSchema: fromJsonSchema({ type: "object", properties: {}, additionalProperties: false }),
		annotations: { readOnlyHint: true, openWorldHint: false },
	};

	readonly #document = this.context.schema.toJSONSchema();

	protected override run(): object {
		return this.#document;
	}
}
