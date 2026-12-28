import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isFunction } from "./is-function";

/**
 * Asserts that `value` is a function, class constructors included.
 *
 * @param message Replaces the default message, `Expected a function.`
 * @throws {AssertionFailedError} When `value` isn't a function.
 *
 * @example
 * import { assertFunction } from "@goodstate/guards/assert-function";
 *
 * const { setup } = await import(pluginUrl);
 *
 * assertFunction(setup, "A plugin must export a setup function.");
 * setup();
 */
export function assertFunction(value: unknown, message?: string): asserts value is Function {
	if (!isFunction(value)) throw new AssertionFailedError("a function", message);
}
