import { SchemaError } from "./schema-error";

/**
 * Raised when exporting a shape that isn't one of the built-in shapes, so it has no JSON Schema form.
 *
 * @example
 * import { ShapeUnsupportedError } from "@goodstate/schema/errors/shape-unsupported-error";
 *
 * try {
 * 	schema.toJSONSchema();
 * } catch (error) {
 * 	if (ShapeUnsupportedError.is(error)) console.error(`No JSON Schema form for a "${error.type}" shape.`);
 * }
 */
export class ShapeUnsupportedError extends SchemaError {
	public override readonly name = "ShapeUnsupportedError";
	/** `type` of the shape that has no JSON Schema form. */
	public readonly type: string;

	constructor(type: string) {
		super(`Unsupported shape type "${type}".`);

		this.type = type;
	}
}
