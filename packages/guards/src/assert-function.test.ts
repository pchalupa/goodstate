import { describe, expect, it } from "vitest";

import { assertFunction } from "./assert-function";
import { AssertionFailedError } from "./errors/assertion-failed-error";

describe("assertFunction", () => {
	it("accepts a function", () => {
		expect(() => assertFunction(() => undefined)).not.toThrow();
	});

	it("throws an AssertionFailedError with the default message", () => {
		const assertInvalidValue = () => assertFunction(1);

		expect(assertInvalidValue).toThrow(AssertionFailedError);
		expect(assertInvalidValue).toThrow("Expected a function.");
	});

	it("throws the given message", () => {
		expect(() => assertFunction(undefined, "Custom message.")).toThrow("Custom message.");
	});
});
