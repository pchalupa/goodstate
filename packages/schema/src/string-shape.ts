import { Shape } from "./shape";

/**
 * Shape of a string that defaults to `""`, as `string()` builds it.
 *
 * @example
 * import { string } from "@goodstate/schema";
 * import { StringShape } from "@goodstate/schema/string-shape";
 *
 * StringShape.is(string()); // true
 * StringShape.is({ type: "string" }); // false
 */
export class StringShape extends Shape {
	public override readonly type = "string" as const;

	/** Returns whether `shape` is a {@link StringShape} instance rather than a look-alike plain object. */
	public static override is(shape: unknown): shape is StringShape {
		return shape instanceof StringShape;
	}
}
