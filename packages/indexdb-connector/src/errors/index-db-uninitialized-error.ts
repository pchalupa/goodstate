import { IndexDbConnectorError } from "./index-db-connector-error";

/**
 * Raised when the database is read or written before it opens or after it closes.
 *
 * @example
 * import { IndexDbUninitializedError } from "@goodstate/indexdb-connector/errors/index-db-uninitialized-error";
 *
 * try {
 * 	await persistence.flush();
 * } catch (error) {
 * 	if (IndexDbUninitializedError.is(error)) persistence.retry();
 * 	else throw error;
 * }
 */
export class IndexDbUninitializedError extends IndexDbConnectorError {
	public override readonly name = "IndexDbUninitializedError";

	constructor() {
		super("Index DB is not initialized.");
	}
}
