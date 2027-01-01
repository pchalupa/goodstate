import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isArray } from "./is-array";

/**
 * Requires an array. Array-like objects fail.
 *
 * @param message Defaults to `Expected an array.`
 * @throws {AssertionFailedError} If the check fails.
 *
 * @example
 * import { assertArray } from "@goodstate/guards/assert-array";
 *
 * const tags: unknown = JSON.parse(text);
 * assertArray(tags, "Expected a list of tags.");
 * tags.map(String); // narrowed to readonly unknown[]
 */
export function assertArray(value: unknown, message?: string): asserts value is readonly unknown[] {
	if (!isArray(value)) throw new AssertionFailedError("an array", message);
}
