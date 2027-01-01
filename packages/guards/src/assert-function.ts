import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isFunction } from "./is-function";

/**
 * Accepts functions and class constructors.
 *
 * @param message Defaults to `Expected a function.`
 * @throws {AssertionFailedError} If the check fails.
 *
 * @example
 * import { assertFunction } from "@goodstate/guards/assert-function";
 *
 * const { setup } = plugin;
 * assertFunction(setup, "A plugin must provide a setup function.");
 * setup();
 */
export function assertFunction(value: unknown, message?: string): asserts value is Function {
	if (!isFunction(value)) throw new AssertionFailedError("a function", message);
}
