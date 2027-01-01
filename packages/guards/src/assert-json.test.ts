import { describe, expect, expectTypeOf, it } from "vitest";

import { assertJSON } from "./assert-json";
import { AssertionFailedError } from "./errors/assertion-failed-error";
import type { JSONValue } from "./is-json";

describe("assertJSON", () => {
	it("accepts JSON data and narrows the value", () => {
		const value: unknown = { tags: ["urgent", null] };

		assertJSON(value);
		expectTypeOf(value).toEqualTypeOf<JSONValue>();
	});

	it("rejects a value that isn't JSON, at any depth", () => {
		expect(() => assertJSON({ tags: [undefined] })).toThrow(AssertionFailedError);
		expect(() => assertJSON({ tags: [undefined] })).toThrow("Expected JSON data.");
	});

	it("throws the given message", () => {
		expect(() => assertJSON(undefined, "Custom message.")).toThrow("Custom message.");
	});
});
