import { Shape } from "./shape";

/**
 * Boolean field defaulting to `false`.
 *
 * @example
 * import { boolean } from "@goodstate/schema";
 * import { BooleanShape } from "@goodstate/schema/boolean-shape";
 *
 * BooleanShape.is(boolean()); // true
 * BooleanShape.is({ type: "boolean" }); // false
 */
export class BooleanShape extends Shape {
	public override readonly type = "boolean" as const;

	/** Checks for a `BooleanShape` instance. */
	public static override is(shape: unknown): shape is BooleanShape {
		return shape instanceof BooleanShape;
	}
}
