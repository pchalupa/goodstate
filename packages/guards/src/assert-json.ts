import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isJson, type JSONValue } from "./is-json";

/**
 * Asserts that `value` is JSON data at every level: strings, numbers, booleans, `null`, arrays and plain objects.
 *
 * `NaN` and `Infinity` pass too, although JSON has no such numbers and `JSON.stringify` writes them as `null`.
 *
 * @param message Replaces the default message, `Expected JSON data.`
 * @throws {AssertionFailedError} When `value` isn't JSON data.
 * @throws {RangeError} When `value` contains itself.
 *
 * @example
 * import { assertJson } from "@goodstate/guards/assert-json";
 *
 * function save(settings: unknown): void {
 * 	assertJson(settings, "Expected settings that JSON can hold.");
 * 	localStorage.setItem("settings", JSON.stringify(settings)); // settings is a JSONValue here
 * }
 */
export function assertJson(value: unknown, message?: string): asserts value is JSONValue {
	if (!isJson(value)) throw new AssertionFailedError("JSON data", message);
}
