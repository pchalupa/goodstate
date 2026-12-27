/**
 * Checks whether `value` is a non-null object, arrays included but functions not.
 *
 * @example
 * import { isObject } from "@goodstate/guards/is-object";
 *
 * isObject([]); // true
 * isObject(null); // false
 * isObject(() => undefined); // false
 */
export function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}
