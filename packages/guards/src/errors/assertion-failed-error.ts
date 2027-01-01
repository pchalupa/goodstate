import { GuardError } from "./guard-error";

/**
 * Raised when an assertion guard fails.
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
 */
export class AssertionFailedError extends GuardError {
	public override readonly name = "AssertionFailedError";

	/**
	 * Defaults to `Expected <expected>.`
	 *
	 * @param expected A noun phrase such as `an array`.
	 */
	constructor(expected: string, message?: string) {
		super(message ?? `Expected ${expected}.`);
	}
}
