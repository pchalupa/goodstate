import type { Entity } from "@goodstate/entities/entity";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { RGA } from "@goodstate/entities/kinds/rga";
import { assertArray } from "@goodstate/guards/assert-array";
import { assertObject } from "@goodstate/guards/assert-object";
import { array, boolean, object, type Shape, string } from "@goodstate/schema";
import { describe, expect, it } from "vitest";

import { EntityDelegate } from "../observation/entity-delegate";
import { createProjector } from "./create-projector";

const read = (schema: Shape, entity: Entity) => createProjector(schema).read(entity);

/** A projector over a tree that drops a changed container's projection and the ones above it, as `Store` does */
const watch = (schema: Shape, entity: Entity) => {
	const projector = createProjector(schema);

	EntityDelegate.attach(entity, {
		report: (_changed, delegate) => {
			let stale: EntityDelegate | undefined = delegate;

			while (stale && projector.invalidate(stale.entity)) stale = stale.parent;
		},
	});

	return projector;
};

describe("Projector", () => {
	it("shows only the fields the schema declares at every level", () => {
		const schema = object({
			title: string(),
			settings: object({ language: string() }),
			tickets: array(object({ title: string() })),
		});
		const root = new GMap({
			title: new LWWRegister("Ticket"),
			secret: new LWWRegister("hidden"),
			settings: new GMap({ language: new LWWRegister("en"), theme: new LWWRegister("dark") }),
			tickets: new RGA([new GMap({ title: new LWWRegister("A"), secret: new LWWRegister("hidden") })]),
		});

		expect(read(schema, root)).toStrictEqual({
			title: "Ticket",
			settings: { language: "en" },
			tickets: [{ title: "A" }],
		});
	});

	it("keeps fields named like inherited properties as own properties", () => {
		const root = new GMap({ constructor: new LWWRegister("c"), toString: new LWWRegister("t") });
		const toString = Object.getOwnPropertyDescriptor(Object.prototype, "toString");

		// oxlint-disable-next-line eslint/no-extend-native
		Object.defineProperty(Object.prototype, "toString", { writable: false });
		let value: unknown;

		try {
			value = read(object({ constructor: string(), toString: string() }), root);
		} finally {
			// oxlint-disable-next-line eslint/no-extend-native
			if (toString) Object.defineProperty(Object.prototype, "toString", toString);
		}

		assertObject(value);
		expect(Object.keys(value)).toStrictEqual(["constructor", "toString"]);
		expect(Object.getOwnPropertyDescriptor(value, "toString")?.value).toBe("t");
	});

	it("shows a declared __proto__ field as an own property", () => {
		const declared = new GMap({ ["__proto__"]: new LWWRegister("saved") });
		const shown = read(object({ ["__proto__"]: string() }), declared);

		assertObject(shown);
		expect(Object.getOwnPropertyDescriptor(shown, "__proto__")?.value).toBe("saved");
		expect(Object.getPrototypeOf(shown)).toBe(Object.prototype);
	});

	it("freezes each container and records the entity behind it without tagging it", () => {
		const tags = new RGA([new LWWRegister("red")]);
		const settings = new GMap({ tags });
		const projector = createProjector(object({ tags: array(string()) }));
		const value = projector.read(settings);

		assertObject(value);
		assertArray(value.tags);

		expect(projector.identify(value)).toBe(settings);
		expect(projector.identify(value.tags)).toBe(tags);
		expect(Reflect.ownKeys(value)).toStrictEqual(["tags"]);
		expect(Reflect.ownKeys(value.tags)).toStrictEqual(["0", "length"]);
		expect(Object.isFrozen(value)).toBe(true);
		expect(Object.isFrozen(value.tags)).toBe(true);
		expect(value).toStrictEqual({ tags: ["red"] });
	});

	it("drops the value it kept for a container anywhere in its tree and tells whether there was one", () => {
		const tags = new RGA([new LWWRegister("red")]);
		const settings = new GMap({ tags });
		const projector = createProjector(object({ tags: array(string()) }));
		const before = projector.read(settings);

		assertObject(before);

		expect(projector.invalidate(tags)).toBe(true);
		expect(projector.invalidate(tags)).toBe(false);
		expect(projector.invalidate(settings)).toBe(true);

		const after = projector.read(settings);

		assertObject(after);

		expect(after).not.toBe(before);
		expect(after.tags).not.toBe(before.tags);
		expect(after).toStrictEqual({ tags: ["red"] });
	});

	it("rebuilds after a change and leaves earlier values intact", () => {
		const title = new LWWRegister("First");
		const item = new GMap({ title });
		const projector = watch(object({ title: string() }), item);
		const before = projector.read(item);

		title.current = "Changed";
		const after = projector.read(item);

		assertObject(before);
		assertObject(after);

		expect(after).toStrictEqual({ title: "Changed" });
		expect(before).toStrictEqual({ title: "First" });
		expect(projector.identify(after)).toBe(item);
		expect(projector.identify(before)).toBe(item);
	});

	it("returns the same value until a change, then rebuilds only the changed path", () => {
		const title = new LWWRegister("First");
		const assignee = new GMap({ name: new LWWRegister("Ann") });
		const second = new GMap({ title: new LWWRegister("Second") });
		const settings = new GMap({ theme: new LWWRegister("dark") });
		const tickets = new RGA([new GMap({ title, assignee }), second]);
		const root = new GMap({ tickets, settings });
		const projector = watch(
			object({
				tickets: array(object({ title: string(), assignee: object({ name: string() }) })),
				settings: object({ theme: string() }),
			}),
			root,
		);
		const before = projector.read(root);

		expect(projector.read(root)).toBe(before);

		title.current = "Changed";
		const after = projector.read(root);

		assertObject(before);
		assertObject(after);
		assertArray(before.tickets);
		assertArray(after.tickets);

		const [beforeFirst, beforeSecond] = before.tickets;
		const [afterFirst, afterSecond] = after.tickets;

		assertObject(beforeFirst);
		assertObject(afterFirst);

		expect(afterFirst.title).toBe("Changed");
		expect(after.tickets).not.toBe(before.tickets);
		expect(afterSecond).toBe(beforeSecond);
		expect(afterFirst.assignee).toBe(beforeFirst.assignee);
		expect(after.settings).toBe(before.settings);
	});

	it("reuses surviving items at their new positions", () => {
		const first = new GMap({ title: new LWWRegister("First") }, "first");
		const items = new RGA([first, new GMap({ title: new LWWRegister("Second") })]);
		const projector = watch(array(object({ title: string() })), items);
		const before = projector.read(items);

		items.current = [
			...items.current.filter((row) => row.key !== first.key),
			new GMap({ title: new LWWRegister("Replacement") }, "replacement"),
		];
		const after = projector.read(items);

		assertArray(before);
		assertArray(after);

		expect(after).toStrictEqual([{ title: "Second" }, { title: "Replacement" }]);
		expect(after[0]).toBe(before[1]);
	});

	it("leaves out a declared field the entity doesn't have", () => {
		const value = read(object({ title: string(), done: boolean() }), new GMap({ title: new LWWRegister("A") }));

		expect(value).toStrictEqual({ title: "A" });
	});
});
