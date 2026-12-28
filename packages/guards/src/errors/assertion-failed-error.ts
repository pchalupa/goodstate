import { GuardError } from "./guard-error";

/**
 * Raised when an `assert*` guard receives a value that doesn't match.
 *
 * @example
 * import { assertString } from "@goodstate/guards/assert-string";
 * import { AssertionFailedError } from "@goodstate/guards/errors/assertion-failed-error";
 *
 * try {
 * 	assertString(42);
 * } catch (error) {
 * 	if (AssertionFailedError.is(error)) console.warn(error.message); // logs "Expected a string."
 * }
 *
 * @example
 * import { AssertionFailedError } from "@goodstate/guards/errors/assertion-failed-error";
 *
 * function assertNumber(value: unknown): asserts value is number {
 * 	if (typeof value !== "number") throw new AssertionFailedError("a number");
 * }
 */
export class AssertionFailedError extends GuardError {
	public override readonly name = "AssertionFailedError";

	/**
	 * Creates the error with the message `Expected <expected>.` unless `message` replaces it.
	 *
	 * @param expected What the value should have been, as a noun phrase such as `an array`.
	 */
	constructor(expected: string, message?: string) {
		super(message ?? `Expected ${expected}.`);
	}
}
