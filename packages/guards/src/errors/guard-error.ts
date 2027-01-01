/**
 * Base class of `@goodstate/guards` errors.
 *
 * @example
 * import { assertPlainObject } from "@goodstate/guards/assert-plain-object";
 * import { GuardError } from "@goodstate/guards/errors/guard-error";
 *
 * try {
 * 	assertPlainObject(JSON.parse(text));
 * } catch (error) {
 * 	if (!GuardError.is(error)) throw error;
 *
 * 	console.warn("Ignored settings that aren't an object.", error);
 * }
 */
export class GuardError extends Error {
	public override readonly name: string = "GuardError";

	/** Matches this error class and its subclasses. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
