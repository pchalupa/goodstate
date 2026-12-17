import { describe, expect, expectTypeOf, it } from "vitest";

import { assertNull } from "./assert-null";
import { AssertionFailedError } from "./errors/assertion-failed-error";

describe("assertNull", () => {
	it("accepts null and narrows the value", () => {
		const value: unknown = null;

		assertNull(value);
		expectTypeOf(value).toEqualTypeOf<null>();
	});

	it("rejects non-null values with an assertion error", () => {
		expect(() => assertNull(undefined)).toThrow(AssertionFailedError);
		expect(() => assertNull(undefined)).toThrow("Expected null.");
		expect(() => assertNull(false)).toThrow(AssertionFailedError);
	});

	it("uses the given error message", () => {
		expect(() => assertNull(0, "Custom message.")).toThrow("Custom message.");
	});
});
