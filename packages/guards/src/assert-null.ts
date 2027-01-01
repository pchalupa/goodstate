import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isNull } from "./is-null";

/**
 * Rejects every value except `null`.
 *
 * @param message Defaults to `Expected null.`
 * @throws {AssertionFailedError} If the check fails.
 *
 * @example
 * import { assertNull } from "@goodstate/guards/assert-null";
 *
 * assertNull(document.querySelector("dialog[open]"), "Close the open dialog first.");
 */
export function assertNull(value: unknown, message?: string): asserts value is null {
	if (!isNull(value)) throw new AssertionFailedError("null", message);
}
