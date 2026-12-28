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
export type Infer<Schema> = Schema extends { readonly type: "string" }
	? string
	: Schema extends { readonly type: "number" }
		? number
		: Schema extends { readonly type: "boolean" }
			? boolean
			: Schema extends { readonly type: "enumeration"; readonly literals: ReadonlyArray<infer Literal> }
				? Literal
				: Schema extends { readonly type: "array"; readonly items: infer Item }
					? Array<Infer<Item>>
					: Schema extends { readonly properties: infer Properties }
						? { [Key in keyof Properties]: Infer<Properties[Key]> }
						: unknown;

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
export abstract class Shape {
	/** Kind of value the shape describes, which {@link Infer} reads to derive its TypeScript type. */
	public abstract readonly type: "string" | "number" | "boolean" | "enumeration" | "object" | "array";
	/** Short name set by `entitle`, exported as the JSON Schema `title`. */
	declare public title?: string;
	/** Longer explanation set by `describe`, exported as the JSON Schema `description`. */
	declare public description?: string;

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
