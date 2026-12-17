import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isArray } from "./is-array";

/**
 * Asserts that `value` is an array.
 * @throws {AssertionFailedError} When `value` isn't an array.
 */
export function assertArray(value: unknown, message?: string): asserts value is readonly unknown[] {
	if (!isArray(value)) throw new AssertionFailedError("an array", message);
}
