import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isJSON, type JSONValue } from "./is-json";

/**
 * Requires JSON data at any depth. `NaN` and `Infinity` pass, `undefined` members don't.
 *
 * @param message Defaults to `Expected JSON data.`
 * @throws {AssertionFailedError} If the check fails.
 * @throws {RangeError} For circular data, or data nested thousands of levels deep.
 *
 * @example
 * import { assertJSON } from "@goodstate/guards/assert-json";
 *
 * function save(settings: unknown): void {
 * 	assertJSON(settings, "Expected settings that JSON can hold.");
 * 	localStorage.setItem("settings", JSON.stringify(settings)); // narrowed to JSONValue
 * }
 */
export function assertJSON(value: unknown, message?: string): asserts value is JSONValue {
	if (!isJSON(value)) throw new AssertionFailedError("JSON data", message);
}
