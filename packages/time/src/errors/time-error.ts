/**
 * Base class of `@goodstate/time` errors.
 *
 * @example
 * import { TimeError } from "@goodstate/time/errors/time-error";
 *
 * try {
 * 	store.merge(entries);
 * } catch (error) {
 * 	if (!TimeError.is(error)) throw error;
 *
 * 	console.warn("Skipped entries with a timestamp this replica can't use.", error);
 * }
 */
export class TimeError extends Error {
	public override readonly name: string = "TimeError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
