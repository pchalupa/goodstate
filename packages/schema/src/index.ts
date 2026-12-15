import { ArrayShape } from "./array-shape";
import { BooleanShape } from "./boolean-shape";
import { EnumerationShape } from "./enumeration-shape";
import { NumberShape } from "./number-shape";
import { ObjectShape } from "./object-shape";
import type { Shape } from "./shape";
import { StringShape } from "./string-shape";

export type { JSONSchemaDocument, JSONSchemaNode } from "./json-schema-document";

export { JSONSchemaUnsupportedError } from "./json-schema-unsupported-error";

export { Schema } from "./schema";

export { SchemaTitleConflictError } from "./schema-title-conflict-error";

export type { InferStateType, Shape } from "./shape";

/**
 * Describes a string.
 *
 * @example
 * const title = string().describe("Ticket title.");
 */
export function string(): StringShape {
	return new StringShape();
}

/**
 * Describes a number.
 *
 * @example
 * const algorithm = number().describe("COSE algorithm identifier.");
 */
export function number(): NumberShape {
	return new NumberShape();
}

/**
 * Describes a boolean.
 *
 * @example
 * const archived = boolean().describe("Hidden from the board when true.");
 */
export function boolean(): BooleanShape {
	return new BooleanShape();
}

/**
 * Describes one of a fixed list of string literals.
 *
 * @param literals Allowed values. The literal types are kept, so you don't need `as const`.
 *
 * @example
 * const status = enumeration("todo", "in-progress", "done");
 *
 * type Status = InferStateType<typeof status>; // "todo" | "in-progress" | "done"
 */
export function enumeration<const Literals extends readonly [string, ...string[]]>(
	...literals: Literals
): EnumerationShape<Literals> {
	return new EnumerationShape(literals);
}

/**
 * Describes an object with a fixed set of properties.
 *
 * @example
 * const schema = object({
 * 	language: enumeration("en", "cs"),
 * 	tickets: array(object({ id: string(), title: string() })),
 * });
 */
export function object<Properties extends Record<string, Shape>>(properties: Properties): ObjectShape<Properties> {
	return new ObjectShape(properties);
}

/**
 * Describes a list of items of the same schema.
 *
 * @example
 * const tags = array(object({ name: string() }));
 */
export function array<Item extends Shape>(items: Item): ArrayShape<Item> {
	return new ArrayShape(items);
}
