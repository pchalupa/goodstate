/** Base class of `@goodstate/indexdb-connector` errors */
export class IndexDbConnectorError extends Error {
	public override readonly name: string = "IndexDbConnectorError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
