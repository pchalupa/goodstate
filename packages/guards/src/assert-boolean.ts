import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isBoolean } from "./is-boolean";

/**
 * Requires a primitive boolean.
 *
 * @param message Defaults to `Expected a boolean.`
 * @throws {AssertionFailedError} If the check fails.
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
