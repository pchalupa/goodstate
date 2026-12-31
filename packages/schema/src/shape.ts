/**
 * TypeScript type of the values a schema or shape describes.
 *
 * @example
 * import { type Infer, object, string } from "@goodstate/schema";
 *
 * const ticket = object({ id: string(), title: string() });
 *
 * type Ticket = Infer<typeof ticket>; // { id: string; title: string }
 */
export type Infer<Target extends Readable<unknown>> = Target extends { readonly properties: infer Properties }
	? { [Name in keyof Properties]: Properties[Name] extends Readable<unknown> ? Infer<Properties[Name]> : never }
	: Target extends Readable<infer Value>
		? Value
		: never;

/**
 * Object that a record of shapes describes, one value per shape.
 *
 * @example
 * import type { NumberShape } from "@goodstate/schema/number-shape";
 * import type { Values } from "@goodstate/schema/shape";
 * import type { StringShape } from "@goodstate/schema/string-shape";
 *
 * type Ticket = Values<{ title: StringShape; votes: NumberShape }>; // { title: string; votes: number }
 */
export type Values<Properties> = {
	[Name in keyof Properties]: Properties[Name] extends Readable<unknown> ? Infer<Properties[Name]> : never;
};

/**
 * Record of shapes in which each one describes its own inferred type.
 *
 * TypeScript can't tell that of a type parameter, so a generic function that passes one to `object()` or
 * `new Schema()` has to ask for it.
 *
 * @example
 * import { object, type Shape, type Shapes } from "@goodstate/schema";
 * import type { ObjectShape } from "@goodstate/schema/object-shape";
 *
 * function row<Properties extends Record<string, Shape>>(
 * 	properties: Properties & Shapes<Properties>,
 * ): ObjectShape<Properties> {
 * 	return object(properties).describe("Row of a table.");
 * }
 */
export type Shapes<Properties> = { readonly [Name in keyof Properties]: Shape<Values<Properties>[Name]> };

/**
 * Record of shapes that together describe `State`, one per property.
 *
 * @example
 * import { number, string } from "@goodstate/schema";
 * import type { ShapesOf } from "@goodstate/schema/shape";
 *
 * const ticket: ShapesOf<{ title: string; votes: number }> = { title: string(), votes: number() };
 */
export type ShapesOf<State> = { readonly [Name in keyof State]: Shape<State[Name]> };

/**
 * Schema or shape, typed by the value it describes.
 *
 * TypeScript can't tell what a type parameter describes, so a generic function that passes one to `new Store()` has
 * to ask for it.
 *
 * @example
 * import type { Infer, Readable, Schema } from "@goodstate/schema";
 * import { Store } from "@goodstate/store";
 *
 * function openStore<StateSchema extends Schema>(
 * 	schema: StateSchema & Readable<Infer<StateSchema>>,
 * ): Store<StateSchema> {
 * 	return new Store(schema);
 * }
 */
export interface Readable<Value> {
	/** Returns the value `source` holds, read through `reader`. */
	read<Source>(source: Source, reader: Reader<Source>): Value;
}

/**
 * Access to one kind of stored data, through which schemas and shapes read their values.
 *
 * Every shape calls the method that fits it, which reads the values inside with the shapes it gets.
 *
 * @example
 * import { assertArray } from "@goodstate/guards/assert-array";
 * import { assertObject } from "@goodstate/guards/assert-object";
 * import { number, object, string } from "@goodstate/schema";
 * import type { Reader } from "@goodstate/schema/shape";
 *
 * const json: Reader<unknown> = {
 * 	scalar: (source) => source,
 * 	list(source, items) {
 * 		assertArray(source);
 *
 * 		return source.map((item) => items.read(item, json));
 * 	},
 * 	map(source, properties, defaults) {
 * 		assertObject(source);
 *
 * 		const state = { ...defaults };
 *
 * 		for (const name in properties) state[name] = properties[name].read(source[name], json);
 *
 * 		return state;
 * 	},
 * };
 *
 * object({ title: string(), votes: number() }).read({ title: "Bug", votes: "5" }, json); // { title: "Bug", votes: 0 }
 */
export interface Reader<Source> {
	/** Returns the scalar `source` holds, whatever its type. */
	scalar(source: Source): unknown;
	/**
	 * Returns the list `source` holds, with each item read by `items`.
	 *
	 * @param schema Shape being read, the same object on every read.
	 */
	list<Item>(source: Source, items: Shape<Item>, schema: Readable<Item[]>): Item[];
	/**
	 * Returns the object `source` holds, with each property read by its shape in `properties`.
	 *
	 * @param defaults Object to copy and fill in. Every read shares it, so never change it or the values inside.
	 * @param schema Schema or shape being read, the same object on every read.
	 */
	map<State extends object>(
		source: Source,
		properties: ShapesOf<State>,
		defaults: State,
		schema: Readable<State>,
	): State;
}

/**
 * Base class of every shape, the description of one value in a schema.
 *
 * @example
 * import { type Shape, string } from "@goodstate/schema";
 *
 * const labelOf = (shape: Shape) => shape.title ?? shape.type;
 *
 * labelOf(string().entitle("Title")); // "Title"
 */
export abstract class Shape<Value = unknown> implements Readable<Value> {
	/** Kind of value the shape describes. */
	public abstract readonly type: "string" | "number" | "boolean" | "enumeration" | "object" | "array";
	/** Short name set by `entitle`, exported as the JSON Schema `title`. */
	declare public title?: string;
	/** Longer explanation set by `describe`, exported as the JSON Schema `description`. */
	declare public description?: string;

	/**
	 * Returns a new value with every scalar at its default and every list empty.
	 *
	 * @example
	 * object({ title: string(), tags: array(string()) }).createDefault(); // { title: "", tags: [] }
	 */
	public abstract createDefault(): Value;

	/** Returns the value `source` holds, read through `reader`, with the default for a scalar that doesn't fit. */
	public abstract read<Source>(source: Source, reader: Reader<Source>): Value;

	/**
	 * Sets the shape's short name in place, which the JSON Schema export writes as `title`.
	 *
	 * @example
	 * const comment = object({ author: string(), body: string() }).entitle("Ticket comment");
	 */
	public entitle(title: string): this {
		this.title = title;

		return this;
	}

	/**
	 * Sets the shape's longer explanation in place, which the JSON Schema export writes as `description`.
	 *
	 * @example
	 * const assignee = string().describe("User id of the assignee.");
	 */
	public describe(description: string): this {
		this.description = description;

		return this;
	}

	/**
	 * Returns whether `shape` is an instance of any shape class rather than a look-alike plain object.
	 *
	 * @example
	 * Shape.is({ type: "string" }); // false
	 */
	public static is(shape: unknown): shape is Shape {
		return shape instanceof Shape;
	}
}
