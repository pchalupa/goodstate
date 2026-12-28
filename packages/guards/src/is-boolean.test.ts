import { describe, expect, it } from "vitest";

import { isBoolean } from "./is-boolean";

describe("isBoolean", () => {
	it("accepts booleans and rejects other values", () => {
		expect(isBoolean(false)).toBe(true);
		expect(isBoolean(new Boolean(true))).toBe(false);
		expect(isBoolean("true")).toBe(false);
	});
});
