/**
 * Checks whether `value` is an array, as `isArray` does, but narrows it to one you can edit in place.
 *
 * Frozen and readonly arrays pass too, so use it only on an array you may edit.
 *
 * @example
 * import { isMutableArray } from "@goodstate/guards/is-mutable-array";
 *
 * const tags: unknown = JSON.parse(text);
 *
 * if (isMutableArray(tags)) tags.push("urgent"); // tags is an unknown[] here
 */
export function isMutableArray(value: unknown): value is unknown[] {
	return Array.isArray(value);
}
