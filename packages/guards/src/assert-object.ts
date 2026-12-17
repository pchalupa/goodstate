import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isObject } from "./is-object";

/**
 * Asserts that `value` is an object.
 * @throws {AssertionFailedError} When `value` isn't a non-null object.
 */
export function assertObject(value: unknown, message?: string): asserts value is Record<string, unknown> {
	if (!isObject(value)) throw new AssertionFailedError("an object", message);
}
