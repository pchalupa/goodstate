import { Shape } from "./shape";

/**
 * Fixed collection of independently merged properties.
 *
 * @example
 * import { object, string } from "@goodstate/schema";
 * import { ObjectShape } from "@goodstate/schema/object-shape";
 *
 * const ticket = object({ title: string() });
 *
 * ObjectShape.is(ticket); // true
 * Object.keys(ticket.properties); // ["title"]
 */
export class ObjectShape<Properties extends Record<string, Shape>> extends Shape {
	public override readonly type = "object" as const;

	/** Field shapes keyed by name. */
	public readonly properties: Properties;

	constructor(properties: Properties) {
		super();

		this.properties = properties;
	}

	/** Checks for an instance of `ObjectShape`. */
	public static override is(shape: unknown): shape is ObjectShape<Record<string, Shape>> {
		return shape instanceof ObjectShape;
	}
}
