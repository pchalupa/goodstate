import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isString } from "./is-string";

/**
 * Asserts that `value` is a string primitive, not a `String` object.
 *
 * @param message Replaces the default message, `Expected a string.`
 * @throws {AssertionFailedError} When `value` isn't a string.
 *
 * @example
 * import { assertString } from "@goodstate/guards/assert-string";
 *
 * const name = new FormData(form).get("name");
 *
 * assertString(name, "Expected a name, not a file.");
 * name.trim(); // name is a string here
 */
export function assertString(value: unknown, message?: string): asserts value is string {
	if (!isString(value)) throw new AssertionFailedError("a string", message);
}
