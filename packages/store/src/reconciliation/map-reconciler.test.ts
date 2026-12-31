import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { number, string } from "@goodstate/schema";
import { Time } from "@goodstate/time";
import { assert, describe, expect, it } from "vitest";

import { MapReconciler } from "./map-reconciler";
import type { ReconcileContext } from "./reconciler";
import { RegisterReconciler } from "./register-reconciler";

describe("MapReconciler", () => {
	const context: ReconcileContext = {
		inspect: () => undefined,
		fill: () => undefined,
		capture: () => undefined,
		identify: () => undefined,
	};
	const reconciler = new MapReconciler(
		new Map([
			["title", new RegisterReconciler(string())],
			["count", new RegisterReconciler(number())],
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
	});

	describe("reconcile", () => {
		it("ignores a non-object value", () => {
			const entity = reconciler.create({ title: "A" }, "item");
			const before = entity.encode();

			reconciler.reconcile(entity, "oops", context);

			expect(entity.encode()).toStrictEqual(before);
		});
	});

	describe("conform", () => {
		it("keeps fields the schema does not declare", () => {
			const extra = new LWWRegister(true, "extra", Time.now());
			const entity = reconciler.conform(new GMap({ extra }, "item"));

			GMap.assert(entity);
			expect(entity.get("extra")).toBe(extra);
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
});
