import { describe, expect, it } from "vitest";

import { isFunction } from "./is-function";

describe("isFunction", () => {
	it("accepts functions and class constructors", () => {
		expect(isFunction(() => undefined)).toBe(true);
		expect(
			isFunction(
				class Example {
					public value = 0;
				},
			),
		).toBe(true);
	});

	it("rejects values that are not functions", () => {
		expect(isFunction(undefined)).toBe(false);
		expect(isFunction(null)).toBe(false);
		expect(isFunction({})).toBe(false);
	});
});
