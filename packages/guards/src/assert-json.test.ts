import { describe, expect, expectTypeOf, it } from "vitest";

import { assertJson } from "./assert-json";
import { AssertionFailedError } from "./errors/assertion-failed-error";
import type { JSONValue } from "./is-json";

describe("assertJson", () => {
	it("accepts JSON data and narrows the value", () => {
		const value: unknown = { tags: ["urgent", null] };

		assertJson(value);
		expectTypeOf(value).toEqualTypeOf<JSONValue>();
	});

	it("rejects a value that isn't JSON, at any depth", () => {
		expect(() => assertJson({ tags: [undefined] })).toThrow(AssertionFailedError);
		expect(() => assertJson({ tags: [undefined] })).toThrow("Expected JSON data.");
	});

	it("throws the given message", () => {
		expect(() => assertJson(undefined, "Custom message.")).toThrow("Custom message.");
	});
});
