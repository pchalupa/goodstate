import { describe, expect, expectTypeOf, it } from "vitest";

import { isNull } from "./is-null";

describe("isNull", () => {
	it("accepts only null", () => {
		expect(isNull(null)).toBe(true);
		expect(isNull(undefined)).toBe(false);
	});

	it("narrows the value to null", () => {
		const value: unknown = null;

		if (isNull(value)) {
			expectTypeOf(value).toEqualTypeOf<null>();
		}
	});
});
