import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { Time } from "@goodstate/time";
import { assert, describe, expect, it } from "vitest";

import { MapReconciler } from "./map-reconciler";
import type { ReconcileContext } from "./reconciler";
import { RegisterReconciler } from "./register-reconciler";

describe("MapReconciler", () => {
	const context: ReconcileContext = {
		inspect: () => undefined,
		fill: () => undefined,
		identify: () => undefined,
		resolve: (item) => item,
	};
	const reconciler = new MapReconciler(
		new Map([
			["title", new RegisterReconciler("")],
			["count", new RegisterReconciler(0)],
		]),
	);

	describe("create", () => {
		it("creates a field entity for each declared field", () => {
			const entity = reconciler.create({ title: "A", count: 1, extra: true }, "item");

			expect(entity.key).toBe("item");
			expect(entity.get("title")?.key).toBe("title");
			expect(entity.get("title")?.current).toBe("A");
			expect(entity.get("count")?.current).toBe(1);
			expect(entity.get("extra")).toBeUndefined();
		});

		it.each([undefined, "oops"])("creates default fields from %s", (value) => {
			const entity = reconciler.create(value, "item");

			expect(entity.get("title")?.current).toBe("");
			expect(entity.get("count")?.current).toBe(0);
		});

		it("passes its timestamp to its fields", () => {
			const title = reconciler.create(undefined, "item", Time.epoch()).get("title");

			LWWRegister.assert(title);

			expect(title.timestamp.toString()).toBe(Time.epoch().toString());
		});
	});

	describe("reconcile", () => {
		it("reconciles each declared field", () => {
			const entity = reconciler.create({ title: "A", count: 1 }, "item");

			reconciler.reconcile(entity, { title: "B", count: 1 }, context);

			expect(entity.get("title")?.current).toBe("B");
			expect(entity.get("count")?.current).toBe(1);
		});

		it("ignores a non-object value", () => {
			const entity = reconciler.create({ title: "A" }, "item");
			const revision = entity.revision;

			reconciler.reconcile(entity, "oops", context);

			expect(entity.revision).toBe(revision);
		});

		it("ignores an entity that is not a map", () => {
			const entity = new LWWRegister("A", "item");

			reconciler.reconcile(entity, { title: "B" }, context);

			expect(entity.current).toBe("A");
		});
	});

	describe("conform", () => {
		it("fills a missing field with its zero value", () => {
			const entity = reconciler.conform(new GMap({ title: new LWWRegister("A", "title", Time.now()) }, "item"));

			assert(GMap.is(entity));
			expect(entity.key).toBe("item");
			expect(entity.get("title")?.current).toBe("A");
			expect(entity.get("count")?.current).toBe(0);
		});

		it("keeps fields the schema does not declare", () => {
			const extra = new LWWRegister(true, "extra", Time.now());
			const entity = reconciler.conform(new GMap({ extra }, "item"));

			GMap.assert(entity);
			expect(entity.get("extra")).toBe(extra);
		});

		it("returns undefined for another kind", () => {
			expect(reconciler.conform(new LWWRegister("A", "item", Time.now()))).toBeUndefined();
		});

		it("replaces a declared field of another kind with an epoch default", () => {
			const entity = reconciler.conform(new GMap({ count: new GMap({}, "count") }, "item"));

			assert(GMap.is(entity));
			const count = entity.get("count");

			LWWRegister.assert(count);
			expect(count.current).toBe(0);
			expect(count.timestamp.toString()).toBe(Time.epoch().toString());
		});
	});

	describe("get", () => {
		it("returns a declared field's reconciler by name", () => {
			expect(reconciler.get("title")).toBeInstanceOf(RegisterReconciler);
			expect(reconciler.get("extra")).toBeUndefined();
		});
	});
});
