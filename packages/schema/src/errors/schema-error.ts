/**
 * Base class of `@goodstate/schema` errors.
 *
 * @example
 * import { Schema } from "@goodstate/schema";
 * import { SchemaError } from "@goodstate/schema/errors/schema-error";
 *
 * try {
 * 	Schema.fromJSONSchema(json);
 * } catch (error) {
 * 	if (SchemaError.is(error)) console.error(error.message);
 * }
 */
export class SchemaError extends Error {
	public override readonly name: string = "SchemaError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
