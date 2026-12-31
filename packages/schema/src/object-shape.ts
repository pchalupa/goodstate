import { AssertionFailedError } from "@goodstate/guards/errors/assertion-failed-error";

import { type Reader, Shape, type Shapes, type ShapesOf, type Values } from "./shape";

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
export class ObjectShape<Properties extends Record<string, Shape>> extends Shape<Values<Properties>> {
	public override readonly type = "object" as const;

	/** Shapes of the properties, keyed by property name. */
	public readonly properties: Properties;

	/** Same object as `properties`, each shape typed by the value it describes. */
	readonly #shapes: ShapesOf<Values<Properties>>;
	/** Defaults the first read creates, which every read shares and readers copy. */
	#defaults: Values<Properties> | undefined;

	constructor(properties: Properties & Shapes<Properties>) {
		super();

		this.properties = properties;
		this.#shapes = properties;
	}

	public override createDefault(): Values<Properties> {
		const value: Partial<Values<Properties>> = {};

		for (const name in this.#shapes) {
			Object.defineProperty(value, name, { configurable: true, enumerable: true, writable: true });
			value[name] = this.#shapes[name].createDefault();
		}

		assertComplete(value, this.#shapes);

		return value;
	}

	public override read<Source>(source: Source, reader: Reader<Source>): Values<Properties> {
		this.#defaults ??= this.createDefault();

		return reader.map(source, this.#shapes, this.#defaults, this);
	}

	/** Returns whether `shape` is an {@link ObjectShape} instance rather than a look-alike plain object. */
	public static override is(shape: unknown): shape is ObjectShape<Record<string, Shape>> {
		return shape instanceof ObjectShape;
	}
}

/** Asserts that `state` holds every property that `properties` describe. */
function assertComplete<State extends object>(
	state: Partial<State>,
	properties: ShapesOf<State>,
): asserts state is State {
	for (const name in properties) {
		if (!Object.hasOwn(state, name)) throw new AssertionFailedError(`a value for "${name}"`);
	}
}
