import { ArrayShape } from "./array-shape";
import { BooleanShape } from "./boolean-shape";
import { EnumerationShape } from "./enumeration-shape";
import { NumberShape } from "./number-shape";
import { ObjectShape } from "./object-shape";
import type { Shape } from "./shape";
import { StringShape } from "./string-shape";

export { Schema } from "./schema";

export type { Infer, Shape } from "./shape";

/**
 * String defaulting to `""`. Concurrent edits keep the later write.
 *
 * @example
 * import { string } from "@goodstate/schema";
 *
 * const title = string().describe("Ticket title.");
 */
export function string(): StringShape {
	return new StringShape();
}

/**
 * Number defaulting to `0`. Concurrent increments overwrite each other.
 *
 * @example
 * import { number } from "@goodstate/schema";
 *
 * const estimate = number().describe("Estimated hours");
 */
export function number(): NumberShape {
	return new NumberShape();
}

/**
 * Boolean defaulting to `false`.
 *
 * @example
 * import { boolean } from "@goodstate/schema";
 *
 * const archived = boolean().describe("Hidden from the board when true.");
 */
export function boolean(): BooleanShape {
	return new BooleanShape();
}

/**
 * String choice that defaults to the first literal.
 *
 * Merging can introduce undeclared literals from newer schemas.
 *
 * @example
 * import { type Infer, enumeration } from "@goodstate/schema";
 *
 * const status = enumeration("todo", "in-progress", "done");
 *
 * type Status = Infer<typeof status>; // "todo" | "in-progress" | "done"
 */
export function enumeration<const Literals extends readonly [string, ...string[]]>(
	...literals: Literals
): EnumerationShape<Literals> {
	return new EnumerationShape(literals);
}

/**
 * Fixed set of properties that merge independently.
 *
 * @example
 * import { array, object, string } from "@goodstate/schema";
 *
 * const board = object({
 * 	title: string(),
 * 	tickets: array(object({ id: string(), title: string() })),
 * });
 */
export function object<Properties extends Record<string, Shape>>(properties: Properties): ObjectShape<Properties> {
	return new ObjectShape(properties);
}

/**
 * Ordered list that merges by item. Removal wins over a concurrent edit.
 *
 * @example
 * import { array, object, string } from "@goodstate/schema";
 *
 * const tags = array(object({ name: string() }));
 */
export function array<Item extends Shape>(items: Item): ArrayShape<Item> {
	return new ArrayShape(items);
}
