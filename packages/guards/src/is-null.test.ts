import { describe, expect, expectTypeOf, it } from "vitest";

import { isNull } from "./is-null";

describe("isNull", () => {
	it("accepts only null", () => {
		expect(isNull(null)).toBe(true);
		expect(isNull(undefined)).toBe(false);
		expect(isNull(false)).toBe(false);
		expect(isNull(0)).toBe(false);
		expect(isNull("")).toBe(false);
		expect(isNull({})).toBe(false);
	});

	it("narrows the value to null", () => {
		const value: unknown = null;

		expect(isNull(value)).toBe(true);

		if (isNull(value)) {
			expectTypeOf(value).toEqualTypeOf<null>();
		}
	});
});
