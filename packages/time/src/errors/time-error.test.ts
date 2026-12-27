import { describe, expect, it } from "vitest";

import { CounterOverflowError } from "./counter-overflow-error";
import { TimeError } from "./time-error";

describe("TimeError.is", () => {
	it("accepts instances of the class it's called on and its subclasses", () => {
		expect(TimeError.is(new TimeError("failed"))).toBe(true);
		expect(TimeError.is(new CounterOverflowError(1_048_576, 1_048_575))).toBe(true);
	});

	it("rejects superclass instances and other values", () => {
		expect(CounterOverflowError.is(new TimeError("failed"))).toBe(false);
		expect(TimeError.is(new Error("failed"))).toBe(false);
	});
});
