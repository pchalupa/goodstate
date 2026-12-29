import { describe, expect, it } from "vitest";

import { IndexDbConnectorError } from "./index-db-connector-error";
import { IndexDbUninitializedError } from "./index-db-uninitialized-error";

describe("IndexDbConnectorError.is", () => {
	it("accepts instances of the class it's called on and its subclasses", () => {
		expect(IndexDbConnectorError.is(new IndexDbConnectorError("failed"))).toBe(true);
		expect(IndexDbConnectorError.is(new IndexDbUninitializedError())).toBe(true);
	});

	it("rejects superclass instances and other values", () => {
		expect(IndexDbUninitializedError.is(new IndexDbConnectorError("failed"))).toBe(false);
		expect(IndexDbConnectorError.is(new Error("failed"))).toBe(false);
	});
});
