import { AssertionFailedError } from "./errors/assertion-failed-error";
import { isString } from "./is-string";

export function assertString(value: unknown, message?: string): asserts value is string {
	if (!isString(value)) throw new AssertionFailedError("a string", message);
}
