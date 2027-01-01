import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isString } from "./is-string";

/**
 * Requires a primitive string.
 *
 * @param message Defaults to `Expected a string.`
 * @throws {AssertionFailedError} If the check fails.
 *
 * @example
 * import { assertString } from "@goodstate/guards/assert-string";
 *
 * const name = new FormData(form).get("name");
 * assertString(name, "Enter a name.");
 * name.trim(); // narrowed to string
 */
export function assertString(value: unknown, message?: string): asserts value is string {
	if (!isString(value)) throw new AssertionFailedError("a string", message);
}
