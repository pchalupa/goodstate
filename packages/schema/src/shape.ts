/** The data type a schema or shape describes, read from each shape's `type`. */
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

/** Describes the shape of one value in a schema. */
export abstract class Shape {
	public abstract readonly type: "string" | "number" | "boolean" | "enumeration" | "object" | "array";
	declare public title?: string;
	declare public description?: string;

	/**
	 * Sets a short name.
	 *
	 * @example
	 * const comment = object({ author: string(), body: string() }).entitle("Ticket comment");
	 */
	public entitle(title: string): this {
		this.title = title;

		return this;
	}

	/**
	 * Sets a longer explanation.
	 *
	 * @example
	 * const assignee = string().describe("User id of the assignee.");
	 */
	public describe(description: string): this {
		this.description = description;

		return this;
	}

	public static is(shape: unknown): shape is Shape {
		return shape instanceof Shape;
	}
}
