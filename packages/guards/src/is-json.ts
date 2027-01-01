import { isArray } from "./is-array";
import { isBoolean } from "./is-boolean";
import { isPlainObject } from "./is-plain-object";
import { isString } from "./is-string";

/**
 * Data that JSON can hold, which {@link isJson} narrows to.
 *
 * @example
 * import type { JSONValue } from "@goodstate/guards/is-json";
 *
 * const settings: JSONValue = { theme: "dark", tags: ["urgent", null] };
 */
export type JSONValue = string | number | boolean | null | JSONValue[] | { [key: string]: JSONValue };

/**
 * Checks whether `value` is JSON data at every level: strings, numbers, booleans, `null`, arrays and plain objects.
 *
 * `NaN` and `Infinity` pass too, although JSON has no such numbers and `JSON.stringify` writes them as `null`.
 *
 * @throws {RangeError} When `value` contains itself.
 *
 * @example
 * import { isJson } from "@goodstate/guards/is-json";
 *
 * isJson({ tags: ["urgent", null] }); // true
 * isJson({ createdAt: new Date() }); // false
 */
export function isJson(value: unknown): value is JSONValue {
	if (isArray(value)) return value.every((element) => isJson(element));

	if (isPlainObject(value)) return Object.values(value).every((member) => isJson(member));

	return value === null || isString(value) || typeof value === "number" || isBoolean(value);
}
