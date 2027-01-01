import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isObject } from "./is-object";

/**
 * Requires a non-null object. Arrays pass, functions fail.
 *
 * @param message Defaults to `Expected an object.`
 * @throws {AssertionFailedError} If the check fails.
 *
 * @example
 * import { assertObject } from "@goodstate/guards/assert-object";
 *
 * const payload: unknown = JSON.parse(event.data);
 * assertObject(payload);
 * if (payload.type === "ping") console.log("pong");
 */
export function assertObject(value: unknown, message?: string): asserts value is Record<string, unknown> {
	if (!isObject(value)) throw new AssertionFailedError("an object", message);
}
