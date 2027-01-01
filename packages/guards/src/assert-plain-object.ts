import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isPlainObject } from "./is-plain-object";

/**
 * Requires `Object.prototype` or `null` as the prototype.
 *
 * @param message Defaults to `Expected a plain object.`
 * @throws {AssertionFailedError} If the check fails.
 *
 * @example
 * import { assertPlainObject } from "@goodstate/guards/assert-plain-object";
 *
 * const settings: unknown = JSON.parse(text);
 * assertPlainObject(settings);
 * Object.keys(settings);
 */
export function assertPlainObject(value: unknown, message?: string): asserts value is Record<string, unknown> {
	if (!isPlainObject(value)) throw new AssertionFailedError("a plain object", message);
}
