import { Shape } from "./shape";

/**
 * Ordered list with one shared item shape.
 *
 * @example
 * import { array, string } from "@goodstate/schema";
 * import { ArrayShape } from "@goodstate/schema/array-shape";
 *
 * const tags = array(string());
 *
 * ArrayShape.is(tags); // true
 * tags.items.type; // "string"
 */
export class ArrayShape<Item extends Shape> extends Shape {
	public override readonly type = "array" as const;

	/** Shape shared by all items. */
	public readonly items: Item;

	constructor(items: Item) {
		super();

		this.items = items;
	}

	/** Checks for an instance of `ArrayShape`. */
	public static override is(shape: unknown): shape is ArrayShape<Shape> {
		return shape instanceof ArrayShape;
	}
}
