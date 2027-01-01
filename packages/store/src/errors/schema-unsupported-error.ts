import { StoreError } from "./store-error";

/**
 * Raised when a custom shape has no built-in entity mapping.
 *
 * @example
 * import { Store } from "@goodstate/store";
 * import { SchemaUnsupportedError } from "@goodstate/store/errors/schema-unsupported-error";
 *
 * try {
 * 	new Store(schema);
 * } catch (error) {
 * 	if (SchemaUnsupportedError.is(error)) console.error(error.message);
 * }
 */
export class SchemaUnsupportedError extends StoreError {
	public override readonly name = "SchemaUnsupportedError";

	constructor(type: string) {
		super(`Unsupported schema type "${type}".`);
	}
}
