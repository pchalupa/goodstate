import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isFunction } from "./is-function";

/**
 * Asserts that `value` is a function.
 * @throws {AssertionFailedError} When `value` isn't a function.
 */
export function assertFunction(value: unknown, message?: string): asserts value is Function {
	if (!isFunction(value)) throw new AssertionFailedError("a function", message);
}
