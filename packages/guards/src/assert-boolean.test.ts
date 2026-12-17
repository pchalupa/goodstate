import { describe, expect, it } from "vitest";

import { assertBoolean } from "./assert-boolean";
import { AssertionFailedError } from "./errors/assertion-failed-error";

describe("assertBoolean", () => {
	it("accepts a boolean", () => {
		expect(() => assertBoolean(false)).not.toThrow();
	});

	it("rejects a string", () => {
		expect(() => assertBoolean("true")).toThrow(AssertionFailedError);
		expect(() => assertBoolean("true")).toThrow("Expected a boolean.");
	});

	it("throws the given message", () => {
		expect(() => assertBoolean(undefined, "Custom message.")).toThrow("Custom message.");
	});
});
