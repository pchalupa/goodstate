import { SchemaError } from "./schema-error";

/**
 * Raised when a JSON Schema document uses something goodstate schemas can't express.
 *
 * @example
 * import { Schema } from "@goodstate/schema";
 * import { JSONSchemaUnsupportedError } from "@goodstate/schema/errors/json-schema-unsupported-error";
 *
 * try {
 * 	Schema.fromJSONSchema(json);
 * } catch (error) {
 * 	if (JSONSchemaUnsupportedError.is(error)) console.error(error.message); // names what it couldn't read
 * }
 */
export class JSONSchemaUnsupportedError extends SchemaError {
	public override readonly name = "JSONSchemaUnsupportedError";
}
