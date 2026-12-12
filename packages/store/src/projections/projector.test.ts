import type { Entity } from "@goodstate/entities/entity";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { RGA } from "@goodstate/entities/kinds/rga";
import { assertArray } from "@goodstate/guards/assert-array";
import { assertObject } from "@goodstate/guards/assert-object";
import { array, boolean, number, object, type Schema, string } from "@goodstate/schema";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createProjector } from "./create-projector";
import { MapProjector } from "./map-projector";
import { ProjectionCache } from "./projection-cache";
import { RegisterProjector } from "./register-projector";

const read = (schema: Schema, entity: Entity) => createProjector(schema).read(entity);

describe("Projector", () => {
	afterEach(() => vi.restoreAllMocks());

	it("shows only the fields the schema declares", () => {
		const schema = object({ title: string() });
		const root = new GMap({ title: new LWWRegister("Ticket"), secret: new LWWRegister("hidden") });

		expect(read(schema, root)).toStrictEqual({ title: "Ticket" });
	});

	it("hides undeclared fields inside list items", () => {
		const schema = object({ tickets: array(object({ title: string() })) });
		const item = new GMap({ title: new LWWRegister("A"), secret: new LWWRegister("hidden") });
		const root = new GMap({ tickets: new RGA([item]) });

		expect(read(schema, root)).toStrictEqual({ tickets: [{ title: "A" }] });
	});

	it("materializes entities into plain values", () => {
		const item = new GMap({ title: new LWWRegister("A"), assignee: new GMap({ name: new LWWRegister("Ann") }) });
		const root = new GMap({
			count: new LWWRegister(1),
			selection: new LWWRegister<string | null>(null),
			missing: new LWWRegister(undefined),
			items: new RGA([item]),
		});
		const schema = object({
			count: number(),
			selection: string(),
			missing: string(),
			items: array(object({ title: string(), assignee: object({ name: string() }) })),
		});

		expect(read(schema, root)).toStrictEqual({
			count: 1,
			selection: null,
			missing: undefined,
			items: [{ title: "A", assignee: { name: "Ann" } }],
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

	it("keeps a __proto__ field as an own property", () => {
		const root = new GMap({ ["__proto__"]: new LWWRegister("saved") });
		const value = read(object({ ["__proto__"]: string() }), root);

		assertObject(value);
		expect(Object.hasOwn(value, "__proto__")).toBe(true);
		expect(Object.getOwnPropertyDescriptor(value, "__proto__")?.value).toBe("saved");
	});

	it("hides undeclared fields in a nested object", () => {
		const schema = object({ settings: object({ language: string() }) });
		const settings = new GMap({ language: new LWWRegister("en"), theme: new LWWRegister("dark") });
		const root = new GMap({ settings });
		const value = read(schema, root);

		expect(value).toStrictEqual({ settings: { language: "en" } });
	});

	it("shows a declared __proto__ field and hides an undeclared one", () => {
		const declared = new GMap({ ["__proto__"]: new LWWRegister("saved") });
		const shown = read(object({ ["__proto__"]: string() }), declared);

		assertObject(shown);
		expect(Object.getOwnPropertyDescriptor(shown, "__proto__")?.value).toBe("saved");
		expect(Object.getPrototypeOf(shown)).toBe(Object.prototype);

		const undeclared = new GMap({ title: new LWWRegister("A"), ["__proto__"]: new LWWRegister("hidden") });
		const hidden = read(object({ title: string() }), undeclared);

		assertObject(hidden);
		expect(Object.hasOwn(hidden, "__proto__")).toBe(false);
		expect(Object.keys(hidden)).toStrictEqual(["title"]);
	});

	it.each(["root", "items"])("rejects mutations to the projected %s", (target) => {
		const root = new GMap({ items: new RGA([new GMap({ title: new LWWRegister("First") })]) });
		const projector = createProjector(object({ items: array(object({ title: string() })) }));
		const value = projector.read(root);

		assertObject(value);
		assertArray(value.items);

		let container: object = value;
		let property = "items";

		if (target === "items") {
			container = value.items;
			property = "0";
		}

		expect(Reflect.set(container, property, "Changed")).toBe(false);
		expect(Reflect.deleteProperty(container, property)).toBe(false);
		expect(Reflect.set(container, "extra", true)).toBe(false);
		expect(projector.read(root)).toBe(value);
		expect(projector.read(root)).toStrictEqual({ items: [{ title: "First" }] });
	});

	it("records the entity behind each container without tagging it", () => {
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
		expect(value).toStrictEqual({ tags: ["red"] });
	});

	it("reads each entity once and returns the same value while nothing changes", () => {
		const tag = new LWWRegister("red");
		const tags = new RGA([tag]);
		const root = new GMap({ tags });
		const projector = createProjector(object({ tags: array(string()) }));
		const tagsReads = vi.spyOn(tags, "current", "get");
		const tagReads = vi.spyOn(tag, "current", "get");
		const value = projector.read(root);

		expect(projector.read(root)).toBe(value);
		expect(tagsReads).toHaveBeenCalledOnce();
		expect(tagReads).toHaveBeenCalledOnce();
	});

	it("rebuilds after a change and leaves earlier values intact", () => {
		const title = new LWWRegister("First");
		const item = new GMap({ title });
		const projector = createProjector(object({ title: string() }));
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

	it("rebuilds only the changed path and reuses everything else", () => {
		const title = new LWWRegister("First");
		const assignee = new GMap({ name: new LWWRegister("Ann") });
		const second = new GMap({ title: new LWWRegister("Second") });
		const settings = new GMap({ theme: new LWWRegister("dark") });
		const tickets = new RGA([new GMap({ title, assignee }), second]);
		const root = new GMap({ tickets, settings });
		const projector = createProjector(
			object({
				tickets: array(object({ title: string(), assignee: object({ name: string() }) })),
				settings: object({ theme: string() }),
			}),
		);
		const before = projector.read(root);
		const secondReads = vi.spyOn(second, "current", "get");
		const assigneeReads = vi.spyOn(assignee, "current", "get");
		const settingsReads = vi.spyOn(settings, "current", "get");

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
		expect(secondReads).not.toHaveBeenCalled();
		expect(assigneeReads).not.toHaveBeenCalled();
		expect(settingsReads).not.toHaveBeenCalled();
	});

	it("reuses surviving items at their new positions", () => {
		const first = new GMap({ title: new LWWRegister("First") }, "first");
		const items = new RGA([first, new GMap({ title: new LWWRegister("Second") })]);
		const projector = createProjector(array(object({ title: string() })));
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

	it("keeps non-entity values by reference", () => {
		const label = { text: "red" };
		const cache = new ProjectionCache();
		const projector = new MapProjector(new Map([["tag", new RegisterProjector(cache)]]), cache);
		const value = projector.read(new GMap({ tag: new LWWRegister({ label }) }));

		assertObject(value);
		assertObject(value.tag);

		expect(value.tag.label).toBe(label);
		label.text = "blue";
		expect(value.tag.label).toStrictEqual({ text: "blue" });
	});

	it("keeps one cache per projector tree", () => {
		const schema = object({ title: string() });
		const root = new GMap({ title: new LWWRegister("A") });
		const first = createProjector(schema);
		const second = createProjector(schema);
		const value = first.read(root);

		assertObject(value);
		expect(first.identify(value)).toBe(root);
		expect(second.identify(value)).toBeUndefined();
		expect(second.read(root)).not.toBe(value);
	});
});
