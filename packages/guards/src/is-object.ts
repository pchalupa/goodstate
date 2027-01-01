/**
 * Accepts non-null objects, including arrays.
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
