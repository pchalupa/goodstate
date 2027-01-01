import { IndexDbConnectorError } from "./index-db-connector-error";

/**
 * Raised when a read or write needs a database that has yet to open or has closed.
 *
 * @example
 * import { IndexDbUninitializedError } from "@goodstate/indexdb-connector/errors/index-db-uninitialized-error";
 *
 * persistence.onError((error) => {
 * 	if (IndexDbUninitializedError.is(error)) console.warn("Database unavailable", error);
 * });
 */
export class IndexDbUninitializedError extends IndexDbConnectorError {
	public override readonly name = "IndexDbUninitializedError";

	constructor() {
		super("Index DB is not initialized.");
	}
}
