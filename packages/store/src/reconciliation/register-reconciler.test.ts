import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { Time } from "@goodstate/time";
import { describe, expect, it } from "vitest";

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
			const revision = entity.revision;

			reconciler.reconcile(entity, "en");
			expect(entity.revision).toBe(revision);

			reconciler.reconcile(entity, "cs");
			expect(entity.current).toBe("cs");
			expect(entity.revision).toBeGreaterThan(revision);
		});

		it("ignores an entity that is not a register", () => {
			const entity = new GMap({}, "item");
			const revision = entity.revision;

			reconciler.reconcile(entity, "A");

			expect(entity.revision).toBe(revision);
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
