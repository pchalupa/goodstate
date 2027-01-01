import { Shape } from "./shape";

/**
 * Text field defaulting to `""`.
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

	/** Checks for a `StringShape` instance. */
	public static override is(shape: unknown): shape is StringShape {
		return shape instanceof StringShape;
	}
}
