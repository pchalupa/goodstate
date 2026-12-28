import { Shape } from "./shape";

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
export class EnumerationShape<Literals extends readonly [string, ...string[]]> extends Shape {
	public override readonly type = "enumeration" as const;

	/** Allowed values in declaration order, the first one being the default. */
	public readonly literals: Literals;

	constructor(literals: Literals) {
		super();

		this.literals = literals;
	}

	/** Returns whether `shape` is an {@link EnumerationShape} instance rather than a look-alike plain object. */
	public static override is(shape: unknown): shape is EnumerationShape<readonly [string, ...string[]]> {
		return shape instanceof EnumerationShape;
	}
}
