import { Shape } from "./shape";

/**
 * String field restricted to a declared set of literals in TypeScript.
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

	/** Values in declaration order. The first is the default. */
	public readonly literals: Literals;

	constructor(literals: Literals) {
		super();

		this.literals = literals;
	}

	/** Checks for an instance of `EnumerationShape`. */
	public static override is(shape: unknown): shape is EnumerationShape<readonly [string, ...string[]]> {
		return shape instanceof EnumerationShape;
	}
}
