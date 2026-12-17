import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isBoolean } from "./is-boolean";

/**
 * Asserts that `value` is a boolean.
 * @throws {AssertionFailedError} When `value` isn't a boolean.
 */
export function assertBoolean(value: unknown, message?: string): asserts value is boolean {
	if (!isBoolean(value)) throw new AssertionFailedError("a boolean", message);
}
