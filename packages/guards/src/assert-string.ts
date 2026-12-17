import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isString } from "./is-string";

/**
 * Asserts that `value` is a string.
 * @throws {AssertionFailedError} When `value` isn't a string.
 */
export function assertString(value: unknown, message?: string): asserts value is string {
	if (!isString(value)) throw new AssertionFailedError("a string", message);
}
