import { describe, expect, expectTypeOf, it } from "vitest";

import { assertMutableArray } from "./assert-mutable-array";
import { AssertionFailedError } from "./errors/assertion-failed-error";

describe("assertMutableArray", () => {
	it("accepts an array and narrows the value to a mutable one", () => {
		const value: unknown = [1, "a"];

		assertMutableArray(value);
		expectTypeOf(value).toEqualTypeOf<unknown[]>();
	});

	it("rejects an array-like", () => {
		expect(() => assertMutableArray({ length: 0 })).toThrow(AssertionFailedError);
		expect(() => assertMutableArray({ length: 0 })).toThrow("Expected an array.");
	});

	it("throws the given message", () => {
		expect(() => assertMutableArray(undefined, "Custom message.")).toThrow("Custom message.");
	});
});
