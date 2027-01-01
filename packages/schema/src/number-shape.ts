import { Shape } from "./shape";

/**
 * Numeric field defaulting to `0`.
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

	/** Checks for a `NumberShape` instance. */
	public static override is(shape: unknown): shape is NumberShape {
		return shape instanceof NumberShape;
	}
}
