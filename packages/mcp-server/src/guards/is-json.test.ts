import { describe, expect, it } from "vitest";

import { isJson } from "./is-json";

describe("isJson", () => {
	it.each([[null], ["text"], [1.5], [false], [[]], [{}], [{ boards: [{ name: "Roadmap", tickets: [1, null] }] }]])(
		"accepts %j",
		(value) => {
			expect(isJson(value)).toBe(true);
		},
	);

	it.each([
		["undefined", undefined],
		["a date", new Date(0)],
		["a map", new Map()],
		["a function", () => {}],
	])("rejects %s, at any depth", (_name, value) => {
		expect(isJson(value)).toBe(false);
		expect(isJson({ boards: [{ value }] })).toBe(false);
	});
});
