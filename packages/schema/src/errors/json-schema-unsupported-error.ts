import { SchemaError } from "./schema-error";

/** Raised when a JSON Schema document uses something goodstate schemas can't express. */
export class JSONSchemaUnsupportedError extends SchemaError {
	public override readonly name = "JSONSchemaUnsupportedError";
}
