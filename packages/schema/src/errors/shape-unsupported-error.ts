import { SchemaError } from "./schema-error";

/** Raised when exporting a shape that isn't one of the built-in shapes, so it has no JSON Schema form. */
export class ShapeUnsupportedError extends SchemaError {
	public override readonly name = "ShapeUnsupportedError";
	public readonly type: string;

	constructor(type: string) {
		super(`Unsupported shape type "${type}".`);

		this.type = type;
	}
}
