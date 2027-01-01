import { isArray } from "./is-array";
import { isBoolean } from "./is-boolean";
import { isPlainObject } from "./is-plain-object";
import { isString } from "./is-string";

/**
 * Data that JSON can hold, which {@link isJSON} narrows to.
 *
 * @example
 * import type { JSONValue } from "@goodstate/guards/is-json";
 *
 * const settings: JSONValue = { theme: "dark", tags: ["urgent", null] };
 */
export type JSONValue = string | number | boolean | null | JSONValue[] | { [key: string]: JSONValue };

/**
 * Accepts JSON data at any depth. `NaN` and `Infinity` pass, `undefined` members don't.
 *
 * @throws {RangeError} For circular data, or data nested thousands of levels deep.
 *
 * @example
 * import { isJSON } from "@goodstate/guards/is-json";
 *
 * isJSON({ tags: ["urgent", null] }); // true
 * isJSON({ createdAt: new Date() }); // false
 */
export function isJSON(value: unknown): value is JSONValue {
	if (isArray(value)) return value.every((element) => isJSON(element));

	if (isPlainObject(value)) return Object.values(value).every((member) => isJSON(member));

	return value === null || isString(value) || typeof value === "number" || isBoolean(value);
}
