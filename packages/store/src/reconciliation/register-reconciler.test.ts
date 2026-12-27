import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { Time } from "@goodstate/time";
import { describe, expect, it, vi } from "vitest";

import { RegisterReconciler } from "./register-reconciler";

describe("RegisterReconciler", () => {
	const reconciler = new RegisterReconciler("");

	describe("create", () => {
		it("creates a register holding the value", () => {
			const entity = reconciler.create("A", "title");

			expect(entity.key).toBe("title");
			expect(entity.current).toBe("A");
		});

		it("creates a register holding the default for an undefined value", () => {
			expect(reconciler.create(undefined, "title").current).toBe("");
		});
	});

	describe("reconcile", () => {
		it("writes the register only when the value changes", () => {
			const entity = reconciler.create("en", "language");
			const delegate = { entityDidChange: vi.fn() };

			entity.delegate = delegate;

			reconciler.reconcile(entity, "en");
			expect(delegate.entityDidChange).not.toHaveBeenCalled();

			reconciler.reconcile(entity, "cs");
			expect(entity.current).toBe("cs");
			expect(delegate.entityDidChange).toHaveBeenCalledExactlyOnceWith(entity);
		});

		it("ignores an entity that is not a register", () => {
			const entity = new GMap({ title: new LWWRegister("A", "title") }, "item");
			const before = entity.encode();

			reconciler.reconcile(entity, "B");

			expect(entity.encode()).toStrictEqual(before);
		});
	});

	describe("conform", () => {
		it("returns the remote register", () => {
			const remote = new LWWRegister("A", "title", Time.now());

			expect(reconciler.conform(remote)).toBe(remote);
		});

		it("returns undefined for another kind", () => {
			expect(reconciler.conform(new GMap({}, "title"))).toBeUndefined();
		});
	});
});
