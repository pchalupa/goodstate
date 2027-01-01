import { isObject } from "./is-object";

/**
 * Accepts objects whose prototype is `Object.prototype` or `null`.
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
