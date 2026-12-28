/**
 * Checks whether `value` is `true` or `false`, not a `Boolean` object.
 *
 * @example
 * import { isBoolean } from "@goodstate/guards/is-boolean";
 *
 * isBoolean(false); // true
 * isBoolean(new Boolean(true)); // false
 */
export function isBoolean(value: unknown): value is boolean {
	return typeof value === "boolean";
}
