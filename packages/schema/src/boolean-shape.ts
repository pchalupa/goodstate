import { isBoolean } from "@goodstate/guards/is-boolean";

import { ScalarShape } from "./scalar-shape";

/**
 * Shape of a boolean that defaults to `false`, as `boolean()` builds it.
 *
 * @example
 * import { boolean } from "@goodstate/schema";
 * import { BooleanShape } from "@goodstate/schema/boolean-shape";
 *
 * BooleanShape.is(boolean()); // true
 * BooleanShape.is({ type: "boolean" }); // false
 */
export class BooleanShape extends ScalarShape<boolean> {
	public override readonly type = "boolean" as const;

	public override createDefault(): boolean {
		return false;
	}

	public override matches(value: unknown): value is boolean {
		return isBoolean(value);
	}

	/** Returns whether `shape` is a {@link BooleanShape} instance rather than a look-alike plain object. */
	public static override is(shape: unknown): shape is BooleanShape {
		return shape instanceof BooleanShape;
	}
}
