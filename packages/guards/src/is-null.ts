/**
 * Checks whether `value` is `null`, not `undefined`.
 *
 * @example
 * import { isNull } from "@goodstate/guards/is-null";
 *
 * isNull(null); // true
 * isNull(undefined); // false
 */
export function isNull(value: unknown): value is null {
	return value === null;
}
