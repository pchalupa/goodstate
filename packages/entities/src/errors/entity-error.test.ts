import { describe, expect, it } from "vitest";

import { EntityError } from "./entity-error";
import { EntityMismatchError } from "./entity-mismatch-error";

describe("EntityError.is", () => {
	it("accepts instances of the class it's called on and its subclasses", () => {
		expect(EntityError.is(new EntityError("failed"))).toBe(true);
		expect(EntityError.is(new EntityMismatchError("RGA"))).toBe(true);
	});

	it("rejects superclass instances and other values", () => {
		expect(EntityMismatchError.is(new EntityError("failed"))).toBe(false);
		expect(EntityError.is(new Error("failed"))).toBe(false);
	});
});
