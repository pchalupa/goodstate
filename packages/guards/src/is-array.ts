/**
 * Accepts arrays, including those from other realms.
 *
 * @example
 * import { isArray } from "@goodstate/guards/is-array";
 *
 * isArray([1, "a"]); // true
 * isArray({ length: 0 }); // false
 */
export function isArray(value: unknown): value is readonly unknown[] {
	return Array.isArray(value);
}
