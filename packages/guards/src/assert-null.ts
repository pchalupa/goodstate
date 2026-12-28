import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isNull } from "./is-null";

/**
 * Asserts that `value` is `null`, not `undefined`.
 *
 * @param message Replaces the default message, `Expected null.`
 * @throws {AssertionFailedError} When `value` isn't `null`.
 *
 * @example
 * import { assertNull } from "@goodstate/guards/assert-null";
 *
 * assertNull(document.querySelector("dialog[open]"), "Close the open dialog first.");
 */
export function assertNull(value: unknown, message?: string): asserts value is null {
	if (!isNull(value)) throw new AssertionFailedError("null", message);
}
