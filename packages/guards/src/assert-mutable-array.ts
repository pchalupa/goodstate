import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isMutableArray } from "./is-mutable-array";

/**
 * Requires an array, even a frozen one, and narrows it to `unknown[]`. Use it only on arrays you may edit.
 *
 * @param message Defaults to `Expected an array.`
 * @throws {AssertionFailedError} If the check fails.
 *
 * @example
 * import { assertMutableArray } from "@goodstate/guards/assert-mutable-array";
 *
 * const tags: unknown = JSON.parse(text);
 *
 * assertMutableArray(tags, "Expected a list of tags.");
 * tags.push("urgent"); // narrowed to unknown[]
 */
export function assertMutableArray(value: unknown, message?: string): asserts value is unknown[] {
	if (!isMutableArray(value)) throw new AssertionFailedError("an array", message);
}
