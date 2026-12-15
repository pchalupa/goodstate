import { GuardError } from "./guard-error";

/** Raised when an `assert*` guard receives a value that doesn't match. */
export class AssertionFailedError extends GuardError {
	public override readonly name = "AssertionFailedError";

	constructor(expected: string, message?: string) {
		super(message ?? `Expected ${expected}.`);
	}
}
