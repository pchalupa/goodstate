import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isBoolean } from "./is-boolean";

/**
 * Asserts that `value` is `true` or `false`, not a `Boolean` object.
 *
 * @param message Replaces the default message, `Expected a boolean.`
 * @throws {AssertionFailedError} When `value` isn't a boolean.
 *
 * @example
 * import { assertBoolean } from "@goodstate/guards/assert-boolean";
 *
 * const enabled: unknown = JSON.parse(localStorage.getItem("notifications") ?? "true");
 *
 * assertBoolean(enabled);
 * toggle.checked = enabled;
 */
export function assertBoolean(value: unknown, message?: string): asserts value is boolean {
	if (!isBoolean(value)) throw new AssertionFailedError("a boolean", message);
}
