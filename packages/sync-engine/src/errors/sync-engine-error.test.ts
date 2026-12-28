import { describe, expect, it } from "vitest";

import { SyncEngineError } from "./sync-engine-error";
import { SyncEngineNotConnectedError } from "./sync-engine-not-connected-error";

describe("SyncEngineError.is", () => {
	it("accepts instances of the class it's called on and its subclasses", () => {
		expect(SyncEngineError.is(new SyncEngineError("failed"))).toBe(true);
		expect(SyncEngineError.is(new SyncEngineNotConnectedError())).toBe(true);
	});

	it("rejects superclass instances and other values", () => {
		expect(SyncEngineNotConnectedError.is(new SyncEngineError("failed"))).toBe(false);
		expect(SyncEngineError.is(new Error("failed"))).toBe(false);
	});
});
