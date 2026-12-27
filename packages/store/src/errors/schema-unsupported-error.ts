import { StoreError } from "./store-error";

/**
 * Raised when a store's schema holds a shape that isn't built in, so the store can't build entities for it.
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
