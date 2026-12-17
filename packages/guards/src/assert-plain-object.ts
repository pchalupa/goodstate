import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isPlainObject } from "./is-plain-object";

/**
 * Asserts that `value` is a plain object.
 * @throws {AssertionFailedError} When `value` isn't a plain object.
 */
export function assertPlainObject(value: unknown, message?: string): asserts value is Record<string, unknown> {
	if (!isPlainObject(value)) throw new AssertionFailedError("a plain object", message);
}
