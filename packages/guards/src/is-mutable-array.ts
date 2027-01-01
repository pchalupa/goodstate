/**
 * Accepts any array, even a frozen one, and narrows it to `unknown[]`. Use it only on arrays you may edit.
 *
 * @example
 * import { isMutableArray } from "@goodstate/guards/is-mutable-array";
 *
 * const tags: unknown = JSON.parse(text);
 *
 * if (isMutableArray(tags)) tags.push("urgent"); // narrowed to unknown[]
 */
export function isMutableArray(value: unknown): value is unknown[] {
	return Array.isArray(value);
}
