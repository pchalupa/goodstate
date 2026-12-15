import { Shape } from "./shape";

/** Shape of a number. */
export class NumberShape extends Shape<number> {
	public override readonly type = "number" as const;

	public static override is(shape: unknown): shape is NumberShape {
		return shape instanceof NumberShape;
	}
}
