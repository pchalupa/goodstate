import { Shape } from "./shape";

/** Shape of a boolean. */
export class BooleanShape extends Shape<boolean> {
	public override readonly type = "boolean" as const;

	public static override is(shape: unknown): shape is BooleanShape {
		return shape instanceof BooleanShape;
	}
}
