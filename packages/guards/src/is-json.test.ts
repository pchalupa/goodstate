import { describe, expect, it } from "vitest";

import { isJSON } from "./is-json";

describe("isJSON", () => {
	it.each([[null], ["text"], [1.5], [false], [[]], [{}], [{ boards: [{ name: "Roadmap", tickets: [1, null] }] }]])(
		"accepts %j",
		(value) => {
			expect(isJSON(value)).toBe(true);
		},
	);

	it.each([
		["undefined", undefined],
		["a date", new Date(0)],
		["a map", new Map()],
		["a function", () => {}],
	])("rejects %s, at any depth", (_name, value) => {
		expect(isJSON(value)).toBe(false);
		expect(isJSON({ boards: [{ value }] })).toBe(false);
	});
});
