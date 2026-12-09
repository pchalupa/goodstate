/** Base class of `@goodstate/indexdb-connector` errors */
export class IndexDbConnectorError extends Error {
	public override readonly name: string = "IndexDbConnectorError";
}
