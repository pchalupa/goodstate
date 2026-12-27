import { describe, expect, it } from "vitest";

import { SchemaUnsupportedError } from "./schema-unsupported-error";
import { StoreError } from "./store-error";

describe("StoreError.is", () => {
	it("accepts instances of the class it's called on and its subclasses", () => {
		expect(StoreError.is(new StoreError("failed"))).toBe(true);
		expect(StoreError.is(new SchemaUnsupportedError("tuple"))).toBe(true);
	});

	it("rejects superclass instances and other values", () => {
		expect(SchemaUnsupportedError.is(new StoreError("failed"))).toBe(false);
		expect(StoreError.is(new Error("failed"))).toBe(false);
	});
});
