import { describe, expect, it } from "vitest";

import { AssertionFailedError } from "./assertion-failed-error";
import { GuardError } from "./guard-error";

describe("GuardError.is", () => {
	it("accepts instances of the class it's called on and its subclasses", () => {
		expect(GuardError.is(new GuardError("failed"))).toBe(true);
		expect(GuardError.is(new AssertionFailedError("a string"))).toBe(true);
		expect(AssertionFailedError.is(new AssertionFailedError("a string"))).toBe(true);
	});

	it("rejects superclass instances and other values", () => {
		expect(AssertionFailedError.is(new GuardError("failed"))).toBe(false);
		expect(GuardError.is(new Error("failed"))).toBe(false);
		expect(GuardError.is(undefined)).toBe(false);
	});
});
