import { IndexDbConnectorError } from "./index-db-connector-error";

/** Raised when the database is read or written before it opens or after it closes. */
export class IndexDbUninitializedError extends IndexDbConnectorError {
	public override readonly name = "IndexDbUninitializedError";

	constructor() {
		super("Index DB is not initialized.");
	}
}
