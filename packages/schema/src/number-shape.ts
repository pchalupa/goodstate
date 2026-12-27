import { Shape } from "./shape";

/**
 * Shape of a number that defaults to `0`, as `number()` builds it.
 *
 * @example
 * import { number } from "@goodstate/schema";
 * import { NumberShape } from "@goodstate/schema/number-shape";
 *
 * NumberShape.is(number()); // true
 * NumberShape.is({ type: "number" }); // false
 */
export class NumberShape extends Shape {
	public override readonly type = "number" as const;

	/** Returns whether `shape` is a {@link NumberShape} instance rather than a look-alike plain object. */
	public static override is(shape: unknown): shape is NumberShape {
		return shape instanceof NumberShape;
	}
}
