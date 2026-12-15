/** Base class of `@goodstate/schema` errors */
export class SchemaError extends Error {
	public override readonly name: string = "SchemaError";
}
