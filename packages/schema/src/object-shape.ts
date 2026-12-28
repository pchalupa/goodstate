import { Shape } from "./shape";

/**
 * Shape of an object with a fixed set of properties, as `object()` builds it.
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

	/** Shapes of the properties, keyed by property name. */
	public readonly properties: Properties;

	constructor(properties: Properties) {
		super();

		this.properties = properties;
	}

	/** Returns whether `shape` is an {@link ObjectShape} instance rather than a look-alike plain object. */
	public static override is(shape: unknown): shape is ObjectShape<Record<string, Shape>> {
		return shape instanceof ObjectShape;
	}
}
