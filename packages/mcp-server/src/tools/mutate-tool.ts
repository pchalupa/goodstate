import { isArray } from "@goodstate/guards/is-array";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import type { Schema } from "@goodstate/schema";
import { fromJsonSchema } from "@modelcontextprotocol/server";

import { InputInvalidError } from "../errors/input-invalid-error";
import { McpServerError } from "../errors/mcp-server-error";
import { OperationInvalidError } from "../errors/operation-invalid-error";
import { createOperation } from "../json-patch/create-operation";
import type { Operation, Outcome } from "../json-patch/operations/operation";
import { Tool, type ToolDefinition } from "./tool";

/** An applied operation, with the path its target had right after it. */
interface AppliedOperation extends Outcome {
	readonly op: Operation["op"];
}

/** What the `mutate` tool needs of a store. */
interface MutateContext {
	readonly schema: Schema;
	/** Applies the edits `recipe` makes to a draft of the state as one change, or nothing when `recipe` throws. */
	mutate(recipe: (draft: unknown) => void): void;
}

/** Tool that applies a JSON Patch as one change. */
export class MutateTool extends Tool<MutateContext> {
	public override readonly name = "mutate";
	public override readonly definition: ToolDefinition = {
		title: "Edit state",
		description: [
			"Applies a JSON Patch (RFC 6902) as one change: every operation, or none when one fails. The change syncs to every replica and merges with their edits, and a removed element stays removed.",
			'Paths are JSON Pointers (RFC 6901): an array element is named by its index, and - is the position after the last one. An index names another element once anyone edits the array, other replicas included. Guard against that: before the operations that use an index, put a test of the id of every array element their path passes through, such as {"op": "test", "path": "/boards/0/id", "value": "b1"}.',
			"- add: inserts `value` as a new element at an array index or at -. Properties it leaves out get their defaults, and a missing `id` is generated. On a property it acts as replace.",
			"- replace: writes a scalar or an array of scalars. Change an object one property at a time, and an array of objects with add, remove and move.",
			"- remove: removes an array element. A property can't be removed.",
			"- move: moves the array element at `from` to `path`. Inside one array a moved object keeps the edits other replicas make to it.",
			"- test: fails the patch unless the value at `path` equals `value`.",
			"The result lists each operation with the path its target has right after it. An added element comes back as `value`, with its defaults and its `id`.",
		].join("\n"),
		inputSchema: fromJsonSchema({
			type: "object",
			properties: {
				patch: {
					type: "array",
					minItems: 1,
					description: "JSON Patch operations, applied in order.",
					items: {
						type: "object",
						properties: {
							op: {
								type: "string",
								enum: ["add", "remove", "replace", "move", "test"],
								description: "Operation to apply.",
							},
							path: {
								type: "string",
								description: "JSON Pointer of the target, such as /boards/0/tickets/3/status.",
							},
							from: { type: "string", description: "For move: JSON Pointer of the source." },
							value: { description: "For add, replace and test: the value." },
						},
						required: ["op", "path"],
					},
				},
			},
			required: ["patch"],
			additionalProperties: false,
		}),
		annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
	};

	protected override run(input: unknown): { operations: AppliedOperation[] } {
		const patch = this.#parse(input);
		const operations: AppliedOperation[] = [];

		this.context.mutate((draft) => {
			for (const [index, operation] of patch.entries()) {
				const { op, path } = operation;

				try {
					operations.push({ op, ...operation.apply(this.context.schema, draft) });
				} catch (error) {
					if (McpServerError.is(error)) {
						throw new OperationInvalidError(index, op, path.toString(), error.message, { cause: error });
					}

					throw error;
				}
			}
		});

		return { operations };
	}

	/** Narrows a tool input to the operations of its patch. */
	#parse(input: unknown): Operation[] {
		if (isPlainObject(input)) {
			const { patch } = input;

			if (isArray(patch) && patch.length > 0) {
				return patch.map((entry, index) => createOperation(entry, `patch[${index}]`));
			}

			throw new InputInvalidError("patch must be a list with at least one operation");
		}

		throw new InputInvalidError("the input must be an object");
	}
}
