/**
 * Accepts functions, including class constructors.
 *
 * @example
 * import { isFunction } from "@goodstate/guards/is-function";
 *
 * isFunction(() => undefined); // true
 * isFunction(Map); // true
 * isFunction({}); // false
 */
export function isFunction(value: unknown): value is Function {
	return typeof value === "function";
}
