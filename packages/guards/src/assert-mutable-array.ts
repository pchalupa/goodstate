import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isMutableArray } from "./is-mutable-array";

/**
 * Asserts that `value` is an array, as `assertArray` does, but narrows it to one you can edit in place.
 *
 * Frozen and readonly arrays pass too, so use it only on an array you may edit.
 *
 * @param message Replaces the default message, `Expected an array.`
 * @throws {AssertionFailedError} When `value` isn't an array.
 *
 * @example
 * import { assertMutableArray } from "@goodstate/guards/assert-mutable-array";
 *
 * const tags: unknown = JSON.parse(text);
 *
 * assertMutableArray(tags, "Expected a list of tags.");
 * tags.push("urgent"); // tags is an unknown[] here
 */
export function assertMutableArray(value: unknown, message?: string): asserts value is unknown[] {
	if (!isMutableArray(value)) throw new AssertionFailedError("an array", message);
}
