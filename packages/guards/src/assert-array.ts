import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isArray } from "./is-array";

/**
 * Asserts that `value` is an array, not an array-like such as `arguments`.
 *
 * @param message Replaces the default message, `Expected an array.`
 * @throws {AssertionFailedError} When `value` isn't an array.
 *
 * @example
 * import { assertArray } from "@goodstate/guards/assert-array";
 *
 * const tags: unknown = JSON.parse(text);
 *
 * assertArray(tags, "Expected a list of tags.");
 * tags.map(String); // tags is a readonly unknown[] here
 */
export function assertArray(value: unknown, message?: string): asserts value is readonly unknown[] {
	if (!isArray(value)) throw new AssertionFailedError("an array", message);
}
