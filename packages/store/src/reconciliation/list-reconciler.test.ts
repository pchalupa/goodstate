import type { Entity } from "@goodstate/entities/entity";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { RGA } from "@goodstate/entities/kinds/rga";
import { Time } from "@goodstate/time";
import { assert, describe, expect, it, vi } from "vitest";

import { ListReconciler } from "./list-reconciler";
import { MapReconciler } from "./map-reconciler";
import type { ReconcileContext } from "./reconciler";
import { RegisterReconciler } from "./register-reconciler";

const titleOf = (item: Entity | undefined): unknown => {
	if (!GMap.is(item)) return undefined;

	return item.get("title")?.current;
};

const positionsOf = (rga: RGA<Entity>) => Object.values(rga.encode().metadata.positions);

const tombstonesOf = (rga: RGA<Entity>) => rga.encode().metadata.tombstones;

describe("ListReconciler", () => {
	const entities = new WeakMap<object, Entity>();
	const context: ReconcileContext = {
		inspect: () => undefined,
		fill: () => undefined,
		identify: (value) => entities.get(value),
		resolve: (item) => item,
	};
	const tags = new ListReconciler(new RegisterReconciler(""));
	const items = new ListReconciler(new MapReconciler(new Map([["title", new RegisterReconciler("")]])));

	describe("create", () => {
		it("creates an item entity for each value", () => {
			const list = tags.create(["x", "y"], "tags");

			expect(list.current.map((item) => item.current)).toStrictEqual(["x", "y"]);
		});

		it("creates an empty list from a non-array value", () => {
			expect(tags.create("oops", "tags").current).toStrictEqual([]);
		});

		it("creates default items for holes in a sparse list", () => {
			const value = ["x"];

			value[2] = "z";

			expect(tags.create(value, "tags").current.map((item) => item.current)).toStrictEqual(["x", "", "z"]);
		});

		it("assigns item keys independently of a declared key field", () => {
			const reconciler = new ListReconciler(new MapReconciler(new Map([["key", new RegisterReconciler("")]])));

			expect(reconciler.create([{ key: "c1" }], "items").current[0]?.key).not.toBe("c1");
		});
	});

	describe("reconcile", () => {
		it("matches primitive items by index", () => {
			const list = tags.create(["x", "y"], "tags");
			const [first] = list.current;

			tags.reconcile(list, ["x", "z", "w"], context);

			expect(list.current.map((item) => item.current)).toStrictEqual(["x", "z", "w"]);
			expect(list.current[0]).toBe(first);

			tags.reconcile(list, ["x"], context);

			expect(list.current.map((item) => item.current)).toStrictEqual(["x"]);
		});

		it("treats holes in a sparse list as missing values", () => {
			const list = tags.create(["x"], "tags");
			const value = ["x"];

			value[2] = "z";
			tags.reconcile(list, value, context);

			expect(list.current.map((item) => item.current)).toStrictEqual(["x", "", "z"]);
		});

		it("matches object items by identity", () => {
			const list = items.create([{ title: "A" }], "items");
			const [item] = list.current;
			const draft = { title: "B" };

			assert(item);
			entities.set(draft, item);
			items.reconcile(list, [draft, { title: "C" }], context);

			expect(list.current[0]).toBe(item);
			expect(list.current[1]?.key).not.toBe(item.key);
			expect(list.current).toMatchObject([
				{ current: { title: { current: "B" } } },
				{ current: { title: { current: "C" } } },
			]);
		});

		it("gives an item from another list a new identity", () => {
			const source = items.create([{ title: "A" }], "source");
			const target = items.create([], "target");
			const [item] = source.current;
			const draft = { title: "A" };

			assert(item);
			entities.set(draft, item);
			items.reconcile(target, [draft], context);

			expect(target.current[0]?.key).not.toBe(item.key);
			expect(source.current).toStrictEqual([item]);
		});

		it("gives an object tagged with another entity under the same key a new identity", () => {
			const list = items.create([{ title: "A" }], "items");
			const [item] = list.current;

			assert(item);

			const foreign = new GMap({ title: new LWWRegister("A", "title") }, item.key);
			const value = { title: "B" };

			entities.set(value, foreign);
			items.reconcile(list, [value], context);

			expect(list.current[0]?.key).not.toBe(item.key);
			expect(foreign.get("title")?.current).toBe("A");
		});

		it("moves an item when the draft array is reordered", () => {
			const list = items.create([{ title: "a" }, { title: "b" }, { title: "c" }], "items");
			const [first, second, third] = list.current;
			const drafts = list.current.map((item) => ({ title: titleOf(item) }));

			assert(first && second && third);

			for (const [index, item] of list.current.entries()) {
				entities.set(drafts[index] ?? {}, item);
			}

			items.reconcile(list, [drafts[1], drafts[2], drafts[0]], context);

			expect(list.current).toStrictEqual([second, third, first]);
			expect(positionsOf(list)).toHaveLength(4);
		});

		it("inserts a new object in the middle with one position", () => {
			const list = items.create([{ title: "a" }, { title: "b" }], "items");
			const [first, second] = list.current;
			const a = { title: "a" };
			const b = { title: "b" };

			assert(first && second);
			entities.set(a, first);
			entities.set(b, second);
			items.reconcile(list, [a, { title: "new" }, b], context);

			expect(list.current).toHaveLength(3);
			expect(list.current[0]).toBe(first);
			expect(list.current[2]).toBe(second);
			expect(titleOf(list.current[1])).toBe("new");
			expect(positionsOf(list)).toHaveLength(3);
		});

		it("rewrites primitive values by index without adding a position", () => {
			const list = tags.create(["x", "y"], "tags");

			tags.reconcile(list, ["y", "x"], context);

			expect(list.current.map((item) => item.current)).toStrictEqual(["y", "x"]);
			expect(positionsOf(list)).toHaveLength(2);
		});

		it("leaves the list unassigned when the rows keep their order", () => {
			const list = items.create([{ title: "a" }, { title: "b" }], "items");
			const [first, second] = list.current;
			const a = { title: "A" };
			const b = { title: "b" };

			assert(first && second);
			entities.set(a, first);
			entities.set(b, second);

			const assign = vi.spyOn(list, "current", "set");

			items.reconcile(list, [a, b], context);

			expect(assign).not.toHaveBeenCalled();
			expect(titleOf(list.current[0])).toBe("A");
		});

		it("ignores a non-array value", () => {
			const list = tags.create(["x"], "tags");
			const before = list.encode();

			tags.reconcile(list, "oops", context);

			expect(list.encode()).toStrictEqual(before);
		});
	});

	describe("conform", () => {
		it("completes every item and keeps keys", () => {
			const list = items.conform(new RGA([new GMap({}, "r1"), new GMap({}, "r2")], "list"));

			assert(RGA.is(list));
			expect(list.key).toBe("list");
			expect(list.current.map((item) => item.key)).toStrictEqual(["r1", "r2"]);
			expect(list.current.map((item) => titleOf(item))).toStrictEqual(["", ""]);
		});

		it("returns undefined for another kind", () => {
			expect(items.conform(new LWWRegister("A", "list", Time.now()))).toBeUndefined();
		});

		it("drops items of another kind and keeps tombstones", () => {
			const remote = new RGA<Entity>(
				[new LWWRegister("gone", "r0", Time.now()), new LWWRegister("x", "r1", Time.now()), new GMap({}, "r2")],
				"list",
			);

			remote.current = remote.current.filter((item) => item.key !== "r0");
			const list = items.conform(remote);

			assert(RGA.is(list));
			expect(list.encode().metadata).toStrictEqual(remote.encode().metadata);
			expect(list.current.map((item) => item.key)).toStrictEqual(["r2"]);
			expect(tombstonesOf(list)).toStrictEqual(["r0"]);
		});
	});
});
