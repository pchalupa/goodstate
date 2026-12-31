import { ScalarShape } from "./scalar-shape";

/**
 * Shape of a finite number that defaults to `0`, as `number()` builds it.
 *
 * @example
 * import { number } from "@goodstate/schema";
 * import { NumberShape } from "@goodstate/schema/number-shape";
 *
 * NumberShape.is(number()); // true
 * NumberShape.is({ type: "number" }); // false
 */
export class NumberShape extends ScalarShape<number> {
	public override readonly type = "number" as const;

	public override createDefault(): number {
		return 0;
	}

	/** Returns whether `value` is a finite number, because JSON turns `NaN` and `Infinity` into `null`. */
	public override matches(value: unknown): value is number {
		return Number.isFinite(value);
	}

	/** Returns whether `shape` is a {@link NumberShape} instance rather than a look-alike plain object. */
	public static override is(shape: unknown): shape is NumberShape {
		return shape instanceof NumberShape;
	}
}
