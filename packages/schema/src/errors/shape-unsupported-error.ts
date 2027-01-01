import { SchemaError } from "./schema-error";

/**
 * Raised when a shape has no built-in JSON Schema representation.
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
	/** Unsupported shape type. */
	public readonly type: string;

	constructor(type: string) {
		super(`Unsupported shape type "${type}".`);

		this.type = type;
	}
}
