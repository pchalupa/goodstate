import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isPlainObject } from "./is-plain-object";

/**
 * Asserts that `value` is an object with `Object.prototype` or `null` as its prototype, unlike arrays and class
 * instances.
 *
 * @param message Replaces the default message, `Expected a plain object.`
 * @throws {AssertionFailedError} When `value` isn't a plain object.
 *
 * @example
 * import { assertPlainObject } from "@goodstate/guards/assert-plain-object";
 *
 * const settings: unknown = JSON.parse(text);
 *
 * assertPlainObject(settings, "Expected settings as an object.");
 * Object.entries(settings); // [name, value] pairs of unknown values
 */
export function assertPlainObject(value: unknown, message?: string): asserts value is Record<string, unknown> {
	if (!isPlainObject(value)) throw new AssertionFailedError("a plain object", message);
}
