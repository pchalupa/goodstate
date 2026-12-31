import { isString } from "@goodstate/guards/is-string";

import { ScalarShape } from "./scalar-shape";

declare const undeclared: unique symbol;

/**
 * String an enumeration holds without declaring it, such as a literal that only a newer schema declares.
 *
 * Only a store returns one, so assigning a misspelled literal is still a type error.
 *
 * @example
 * import { enumeration, type UndeclaredLiteral } from "@goodstate/schema";
 *
 * const status = enumeration("todo", "done");
 *
 * type Status = (typeof status.literals)[number]; // "todo" | "done"
 *
 * function labelOf(value: Status | UndeclaredLiteral): string {
 * 	switch (value) {
 * 		case "todo":
 * 			return "To do";
 * 		case "done":
 * 			return "Done";
 * 		default:
 * 			return `Other (${value})`;
 * 	}
 * }
 */
export type UndeclaredLiteral = string & { readonly [undeclared]: true };

/**
 * Shape of one of a fixed list of string literals, as `enumeration()` builds it.
 *
 * @example
 * import { enumeration } from "@goodstate/schema";
 * import { EnumerationShape } from "@goodstate/schema/enumeration-shape";
 *
 * const status = enumeration("todo", "done");
 *
 * EnumerationShape.is(status); // true
 * status.literals; // ["todo", "done"]
 */
export class EnumerationShape<Literals extends readonly [string, ...string[]]> extends ScalarShape<
	Literals[number] | UndeclaredLiteral
> {
	public override readonly type = "enumeration" as const;

	/** Declared values in order, the first one being the default. */
	public readonly literals: Literals;

	constructor(literals: Literals) {
		super();

		this.literals = literals;
	}

	public override createDefault(): Literals[number] {
		return this.literals[0];
	}

	/** Returns whether `value` is a string, because another schema may declare a literal this one doesn't. */
	public override matches(value: unknown): value is Literals[number] | UndeclaredLiteral {
		return isString(value);
	}

	/** Returns whether `shape` is an {@link EnumerationShape} instance rather than a look-alike plain object. */
	public static override is(shape: unknown): shape is EnumerationShape<readonly [string, ...string[]]> {
		return shape instanceof EnumerationShape;
	}
}
