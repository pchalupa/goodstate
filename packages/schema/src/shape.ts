/**
 * Infers the value type of a schema or shape.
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
 * Base class for schema fields.
 *
 * @example
 * import { type Shape, string } from "@goodstate/schema";
 *
 * const labelOf = (shape: Shape) => shape.title ?? shape.type;
 *
 * labelOf(string().entitle("Title")); // "Title"
 */
export abstract class Shape {
	/** Discriminator used by {@link Infer}. */
	public abstract readonly type: "string" | "number" | "boolean" | "enumeration" | "object" | "array";
	/** Short name exported as the JSON Schema `title`. */
	declare public title?: string;
	/** Explanation exported as the JSON Schema `description`. */
	declare public description?: string;

	/**
	 * Sets the JSON Schema `title` in place.
	 *
	 * @example
	 * const comment = object({ author: string(), body: string() }).entitle("Ticket comment");
	 */
	public entitle(title: string): this {
		this.title = title;

		return this;
	}

	/**
	 * Sets the JSON Schema `description` in place.
	 *
	 * @example
	 * const assignee = string().describe("User id of the assignee.");
	 */
	public describe(description: string): this {
		this.description = description;

		return this;
	}

	/**
	 * Accepts instances of every shape class.
	 *
	 * @example
	 * import { Shape } from "@goodstate/schema/shape";
	 *
	 * Shape.is({ type: "string" }); // false
	 */
	public static is(shape: unknown): shape is Shape {
		return shape instanceof Shape;
	}
}
