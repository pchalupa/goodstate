import { type InferStateType, Shape } from "./shape";

/** Shape of an object with a fixed set of properties. */
export class ObjectShape<Properties extends Record<string, Shape>> extends Shape<{
	[Key in keyof Properties]: InferStateType<Properties[Key]>;
}> {
	public override readonly type = "object" as const;

	public readonly properties: Properties;

	constructor(properties: Properties) {
		super();

		this.properties = properties;
	}

	public static override is(shape: unknown): shape is ObjectShape<Record<string, Shape>> {
		return shape instanceof ObjectShape;
	}
}
