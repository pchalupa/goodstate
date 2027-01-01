import { isJSON } from "@goodstate/guards/is-json";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";
import { fromJsonSchema } from "@modelcontextprotocol/server";
import { JSONPathError } from "json-p3";

import { InputInvalidError } from "../errors/input-invalid-error";
import { QueryEnvironment } from "../json-path/query-environment";
import { Tool, type ToolDefinition } from "./tool";

interface QueryNode {
	readonly path: string;
	readonly value: unknown;
}

interface QueryResult {
	readonly nodes: QueryNode[];
}

interface QueryContext {
	query<Result>(selector: (state: unknown) => Result): Result;
}

export class QueryTool extends Tool<QueryContext> {
	public override readonly name = "query";
	public override readonly definition: ToolDefinition = {
		title: "Read state",
		description:
			"Reads the state with a JSONPath expression (RFC 9535), such as $.boards[?@.id == 'b1'].tickets[?@.status == 'done']['id', 'title']. Find a text with $.boards[*].tickets[?search(@.title, '[Rr]efund')], whose pattern is case-sensitive and takes no flags, and a value in a list with $.boards[*].tickets[?@.labels[?@ == 'urgent']]. The result is {\"nodes\": [{\"path\", \"value\"}]}: one node per match, where `path` is the JSON Pointer of the match, ready for mutate. Read only what you need: narrow the query with a filter, a slice such as [0:20], or fewer members.",
		inputSchema: fromJsonSchema({
			type: "object",
			properties: {
				jsonpath: { type: "string", description: "JSONPath expression. $ is the whole state." },
			},
			required: ["jsonpath"],
			additionalProperties: false,
		}),
		annotations: { readOnlyHint: true, openWorldHint: false },
	};

	readonly #environment = new QueryEnvironment();

	protected override run(input: unknown): QueryResult {
		const expression = this.#parse(input);

		return this.context.query((state) => this.#find(state, expression));
	}

	#parse(input: unknown): string {
		if (isPlainObject(input)) {
			if (isString(input.jsonpath)) return input.jsonpath;

			throw new InputInvalidError("jsonpath must be a string");
		}

		throw new InputInvalidError("the input must be an object");
	}

	#find(state: unknown, expression: string): QueryResult {
		if (isJSON(state)) {
			try {
				const matches = this.#environment.find(expression, state);

				return { nodes: matches.map((match) => ({ path: match.toPointer().toString(), value: match.value })) };
			} catch (error) {
				if (error instanceof JSONPathError) throw new InputInvalidError(`jsonpath: ${error.message}`, { cause: error });

				throw error;
			}
		}

		throw new InputInvalidError("the state isn't JSON");
	}
}
