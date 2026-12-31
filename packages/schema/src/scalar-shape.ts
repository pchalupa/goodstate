import { type Reader, Shape } from "./shape";

/**
 * Base class of the shapes that describe a single value: a string, a number, a boolean or an enumeration.
 *
 * @example
 * import { array, number } from "@goodstate/schema";
 * import { ScalarShape } from "@goodstate/schema/scalar-shape";
 *
 * ScalarShape.is(number()); // true
 * ScalarShape.is(array(number())); // false
 */
export abstract class ScalarShape<Value> extends Shape<Value> {
	/**
	 * Returns whether `value` fits this shape, so a store may write it.
	 *
	 * @example
	 * number().matches("5"); // false
	 */
	public abstract matches(value: unknown): value is Value;

	/**
	 * Returns `value` when it fits this shape, and the default otherwise.
	 *
	 * @example
	 * number().fit("5"); // 0
	 */
	public fit(value: unknown): Value {
		if (this.matches(value)) return value;

		return this.createDefault();
	}

	public override read<Source>(source: Source, reader: Reader<Source>): Value {
		return this.fit(reader.scalar(source));
	}

	/** Returns whether `shape` is a {@link ScalarShape} instance rather than a look-alike plain object. */
	public static override is(shape: unknown): shape is ScalarShape<unknown> {
		return shape instanceof ScalarShape;
	}
}
