import { describe, expect, expectTypeOf, it } from "vitest";

import { isMutableArray } from "./is-mutable-array";

describe("isMutableArray", () => {
	it("accepts arrays and rejects array-likes", () => {
		expect(isMutableArray([1, "a"])).toBe(true);
		expect(isMutableArray({ length: 0 })).toBe(false);
	});

	it("narrows the value to a mutable array", () => {
		const value: unknown = [];

		if (isMutableArray(value)) {
			expectTypeOf(value).toEqualTypeOf<unknown[]>();
		}
	});
});
