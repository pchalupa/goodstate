import { describe, expect, it } from "vitest";

import { isFunction } from "./is-function";

describe("isFunction", () => {
	it("accepts functions and class constructors and rejects other values", () => {
		expect(isFunction(() => undefined)).toBe(true);
		expect(
			isFunction(
				class Example {
					public value = 0;
				},
			),
		).toBe(true);
		expect(isFunction({})).toBe(false);
	});
});
