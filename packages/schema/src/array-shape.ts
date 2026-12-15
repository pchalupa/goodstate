import { type InferStateType, Shape } from "./shape";

/** Shape of a list of items. */
export class ArrayShape<Item extends Shape> extends Shape<Array<InferStateType<Item>>> {
	public override readonly type = "array" as const;

	public readonly items: Item;

	constructor(items: Item) {
		super();

		this.items = items;
	}

	public static override is(shape: unknown): shape is ArrayShape<Shape> {
		return shape instanceof ArrayShape;
	}
}
