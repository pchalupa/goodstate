/**
 * Base class of `@goodstate/indexdb-connector` errors.
 *
 * @example
 * import { IndexDbConnectorError } from "@goodstate/indexdb-connector/errors/index-db-connector-error";
 *
 * try {
 * 	await persistence.flush();
 * } catch (error) {
 * 	if (IndexDbConnectorError.is(error)) console.warn(error.message);
 * 	else throw error;
 * }
 */
export class IndexDbConnectorError extends Error {
	public override readonly name: string = "IndexDbConnectorError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
