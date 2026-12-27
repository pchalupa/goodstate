/**
 * Base class of `@goodstate/store` errors.
 *
 * @example
 * import { Store } from "@goodstate/store";
 * import { StoreError } from "@goodstate/store/errors/store-error";
 *
 * try {
 * 	new Store(schema);
 * } catch (error) {
 * 	if (StoreError.is(error)) console.error(error.message);
 * }
 */
export class StoreError extends Error {
	public override readonly name: string = "StoreError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
