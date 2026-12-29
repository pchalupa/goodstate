import { Time } from "@goodstate/time";
import { TimestampMalformedError } from "@goodstate/time/errors/timestamp-malformed-error";
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";

import { EntityMismatchError } from "../errors/entity-mismatch-error";
import { GMap } from "./g-map";
import { LWWRegister } from "./lww-register";

describe("LWWRegister", () => {
	beforeEach(() => {
		vi.spyOn(Date, "now").mockReturnValue(1000000);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("creates a register with initial value", () => {
		const now = vi.spyOn(Time, "now");
		const register = new LWWRegister("initial");

		expect(register.current).toBe("initial");
		expect(register.toString()).toBe("[object LWWRegister]");
		expect(now).toHaveBeenCalledOnce();
	});

	it("guards a register", () => {
		expect(LWWRegister.is(new LWWRegister("value"))).toBeTruthy();
		expect(LWWRegister.is(new GMap({}))).toBeFalsy();
	});

	it("asserts a register", () => {
		expect(() => LWWRegister.assert(new LWWRegister("value"))).not.toThrow();
		expect(() => LWWRegister.assert(new GMap({}))).toThrow(new EntityMismatchError("LWWRegister"));
	});

	it("encodes its key, value and timestamp", () => {
		const timestamp = Time.epoch();

		expect(new LWWRegister("value", "title", timestamp).encode()).toStrictEqual({
			key: "title",
			data: "value",
			metadata: { kind: "LWWRegister", timestamp: timestamp.toString() },
		});
	});

	it("types its kind as a literal", () => {
		const register = new LWWRegister("value");

		expectTypeOf(register.kind).toEqualTypeOf<"LWWRegister">();
		expectTypeOf(register.encode().metadata.kind).toEqualTypeOf<"LWWRegister">();
	});

	describe("initial defaults", () => {
		it("loses to any timestamped value", () => {
			const register = new LWWRegister("default", "language", Time.epoch());
			const remote = new LWWRegister("saved", "language", new Time(1, 0, "remote"));
			const listener = vi.fn();

			register.delegate = { entityDidChange: listener };

			register.merge(remote);

			expect(register.current).toBe("saved");
			expect(register.timestamp).toBe(remote.timestamp);
			expect(listener).toHaveBeenCalledExactlyOnceWith(register, undefined);
		});

		it("keeps a timestamped value when merging a default, and writes it to the default", () => {
			const register = new LWWRegister("written", "language");
			const remote = new LWWRegister("default", "language", Time.epoch());
			const listener = vi.fn();
			const remoteListener = vi.fn();

			register.delegate = { entityDidChange: listener };
			remote.delegate = { entityDidChange: remoteListener };

			register.merge(remote);

			expect(register.current).toBe("written");
			expect(remote.current).toBe("written");
			expect(listener).not.toHaveBeenCalled();
			expect(remoteListener).toHaveBeenCalledExactlyOnceWith(remote, undefined);
		});

		it("timestamps and notifies an assignment equal to the untouched default", () => {
			const register = new LWWRegister("default", "language", Time.epoch());
			const now = vi.spyOn(Time, "now");
			const listener = vi.fn();

			register.delegate = { entityDidChange: listener };

			register.current = "default";

			expect(register.current).toBe("default");
			expect(register.timestamp.isAfter(Time.epoch())).toBe(true);
			expect(now).toHaveBeenCalledOnce();
			expect(listener).toHaveBeenCalledOnce();
		});
	});

	it("keeps a supplied timestamp without minting a new one", () => {
		const timestamp = new Time(0, 5, "saved-replica");
		const now = vi.spyOn(Time, "now");
		const restored = new LWWRegister("Saved", "saved-key", timestamp);

		expect(restored.timestamp.toString()).toBe("1970-01-01T00:00:00.000Z+00005+saved-replica");
		expect(now).not.toHaveBeenCalled();
	});

	it("derives itself", () => {
		const register = new LWWRegister("value", "key");

		expect(register.derive()).toBe(register);
	});

	it("writes after a decoded register stamped ahead of the local clock", () => {
		const remote = new LWWRegister<unknown>("cs", "language", new Time(Time.now().getTime() + 60_000, 3, "remote"));
		const decoded = LWWRegister.decode(remote.encode());

		decoded.current = "en";

		expect(decoded.timestamp.isAfter(remote.timestamp)).toBe(true);
		remote.merge(decoded);
		expect(remote.current).toBe("en");
	});

	it("rejects a malformed timestamp", () => {
		const malformed = { key: "language", data: "cs", metadata: { kind: "LWWRegister", timestamp: "not-a-time" } };

		expect(() => LWWRegister.decode(malformed)).toThrow(TimestampMalformedError);
	});
});
