import { StoreError } from "./store-error";

/** Raised when the store's schema contains a schema type the store can't build entities for. */
export class SchemaUnsupportedError extends StoreError {
	public override readonly name = "SchemaUnsupportedError";

	constructor(type: string) {
		super(`Unsupported schema type "${type}".`);
	}
}
