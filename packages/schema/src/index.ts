import { ArrayShape } from "./array-shape";
import { BooleanShape } from "./boolean-shape";
import { EnumerationShape } from "./enumeration-shape";
import { NumberShape } from "./number-shape";
import { ObjectShape } from "./object-shape";
import type { Infer, Shape, Shapes } from "./shape";
import { StringShape } from "./string-shape";

export { Schema } from "./schema";

export type { UndeclaredLiteral } from "./enumeration-shape";

export type { Infer, Readable, Shape, Shapes } from "./shape";

/**
 * Describes a string that defaults to `""`.
 *
 * Replicas keep the later of two concurrent writes, so text edited on two replicas at once doesn't merge.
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
 * Describes a number that defaults to `0`.
 *
 * Replicas keep the later of two concurrent writes, so increments made on two replicas at once don't add up. `NaN`
 * and `Infinity` don't fit, because JSON can't hold them.
 *
 * @example
 * import { number } from "@goodstate/schema";
 *
 * const algorithm = number().describe("COSE algorithm identifier.");
 */
export function number(): NumberShape {
	return new NumberShape();
}

/**
 * Describes a boolean that defaults to `false`.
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
 * Describes one of a fixed list of string literals.
 *
 * Merging doesn't check values, so a replica on a newer schema can send a literal this list doesn't declare. The
 * inferred type includes it as an {@link UndeclaredLiteral}.
 *
 * @param literals Allowed values, kept as literal types without `as const`. The first one is the default.
 *
 * @example
 * import { type Infer, enumeration } from "@goodstate/schema";
 *
 * const status = enumeration("todo", "in-progress", "done");
 *
 * type Status = Infer<typeof status>; // "todo" | "in-progress" | "done" | UndeclaredLiteral
 */
export function enumeration<const Literals extends readonly [string, ...string[]]>(
	...literals: Literals
): EnumerationShape<Literals> {
	return new EnumerationShape(literals);
}

/**
 * Describes an object with a fixed set of properties, which replicas merge property by property.
 *
 * @example
 * import { array, object, string } from "@goodstate/schema";
 *
 * const board = object({
 * 	title: string(),
 * 	tickets: array(object({ id: string(), title: string() })),
 * });
 */
export function object<Properties extends Record<string, Shape>>(
	properties: Properties & Shapes<Properties>,
): ObjectShape<Properties> {
	return new ObjectShape<Properties>(properties);
}

/**
 * Describes an ordered list of items of one shape, which replicas merge item by item.
 *
 * An item added on one replica appears on all of them, and a removed item stays removed even when another replica
 * edited it.
 *
 * @example
 * import { array, object, string } from "@goodstate/schema";
 *
 * const tags = array(object({ name: string() }));
 */
export function array<Item extends Shape>(items: Item & Shape<Infer<Item>>): ArrayShape<Item> {
	return new ArrayShape<Item>(items);
}
