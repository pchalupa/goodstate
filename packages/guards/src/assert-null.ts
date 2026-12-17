import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isNull } from "./is-null";

/** Asserts that a value is null. */
export function assertNull(value: unknown, message?: string): asserts value is null {
	if (!isNull(value)) throw new AssertionFailedError("null", message);
}
