import { isObject } from "./is-object";

/**
 * Checks whether `value` is an object with `Object.prototype` or `null` as its prototype, unlike arrays and class
 * instances.
 *
 * @example
 * import { isPlainObject } from "@goodstate/guards/is-plain-object";
 *
 * isPlainObject({ a: 1 }); // true
 * isPlainObject(Object.create(null)); // true
 * isPlainObject(new Map()); // false
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
	if (!isObject(value)) return false;

	const prototype = Object.getPrototypeOf(value);

	return prototype === Object.prototype || prototype === null;
}
