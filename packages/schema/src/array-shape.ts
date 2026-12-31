import { type Infer, type Reader, Shape } from "./shape";

/**
 * Shape of an ordered list whose items all have one shape, as `array()` builds it.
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
export class ArrayShape<Item extends Shape> extends Shape<Array<Infer<Item>>> {
	public override readonly type = "array" as const;

	/** Shape of every item. */
	public readonly items: Item;

	/** Same shape as `items`, typed by the value it describes. */
	readonly #items: Shape<Infer<Item>>;

	constructor(items: Item & Shape<Infer<Item>>) {
		super();

		this.items = items;
		this.#items = items;
	}

	public override createDefault(): Array<Infer<Item>> {
		return [];
	}

	public override read<Source>(source: Source, reader: Reader<Source>): Array<Infer<Item>> {
		return reader.list(source, this.#items, this);
	}

	/** Returns whether `shape` is an {@link ArrayShape} instance rather than a look-alike plain object. */
	public static override is(shape: unknown): shape is ArrayShape<Shape> {
		return shape instanceof ArrayShape;
	}
}
