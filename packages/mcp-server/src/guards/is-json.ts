import { isArray } from "@goodstate/guards/is-array";
import { isBoolean } from "@goodstate/guards/is-boolean";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";
import type { JSONValue } from "json-p3";

/** Tells whether a value is JSON data: scalars, `null`, arrays and plain objects, all the way down. */
export function isJson(value: unknown): value is JSONValue {
	if (isArray(value)) return value.every((element) => isJson(element));

	if (isPlainObject(value)) return Object.values(value).every((member) => isJson(member));

	return value === null || isString(value) || typeof value === "number" || isBoolean(value);
}
