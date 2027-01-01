import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

import type { ToolCall } from "./transcript.ts";

/** How an agent went about a task. None of it is graded. */
export interface Measures {
	readonly calls: number;
	/** Calls the server answered with an error. */
	readonly refused: number;
	/** Characters the agent got back from the tools. */
	readonly read: number;
	/** Patches that name a row by its index. */
	readonly patches: number;
	/** How many of those patches have a `test`. */
	readonly guarded: number;
}

/** Tells whether a path of an operation names a row by its index. */
function hasIndex(path: unknown): boolean {
	return isString(path) && path.split("/").some((segment) => /^\d+$/.test(segment));
}

/** Counts what the summary shows next to the pass rate. */
export function measure(calls: readonly ToolCall[]): Measures {
	const patches = calls.flatMap(({ tool, input }) => {
		if (tool === "mutate" && isObject(input) && isArray(input.patch)) {
			const operations = input.patch.filter(isObject);

			if (operations.some(({ path, from }) => hasIndex(path) || hasIndex(from))) return [operations];
		}

		return [];
	});

	return {
		calls: calls.length,
		refused: calls.filter(({ refused }) => refused).length,
		read: calls.reduce((total, { result }) => total + result.length, 0),
		patches: patches.length,
		guarded: patches.filter((patch) => patch.some(({ op }) => op === "test")).length,
	};
}
