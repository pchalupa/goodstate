import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isObject } from "./is-object";

/**
 * Asserts that `value` is a non-null object, arrays included but functions not.
 *
 * @param message Replaces the default message, `Expected an object.`
 * @throws {AssertionFailedError} When `value` isn't a non-null object.
 *
 * @example
 * import { assertObject } from "@goodstate/guards/assert-object";
 *
 * const payload: unknown = JSON.parse(event.data);
 *
 * assertObject(payload);
 * payload.type; // unknown, ready to narrow further
 */
export function assertObject(value: unknown, message?: string): asserts value is Record<string, unknown> {
	if (!isObject(value)) throw new AssertionFailedError("an object", message);
}
