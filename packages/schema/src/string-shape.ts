import { Shape } from "./shape";

/** Shape of a string. */
export class StringShape extends Shape<string> {
	public override readonly type = "string" as const;

	public static override is(shape: unknown): shape is StringShape {
		return shape instanceof StringShape;
	}
}
