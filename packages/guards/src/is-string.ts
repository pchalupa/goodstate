/**
 * Checks whether `value` is a string primitive, not a `String` object.
 *
 * @example
 * import { isString } from "@goodstate/guards/is-string";
 *
 * isString("abc"); // true
 * isString(new String("abc")); // false
 */
export function isString(value: unknown): value is string {
	return typeof value === "string";
}
