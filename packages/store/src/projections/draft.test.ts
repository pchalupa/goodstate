import { Entity } from "@goodstate/entities/entity";
import { EntityMismatchError } from "@goodstate/entities/errors/entity-mismatch-error";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { RGA } from "@goodstate/entities/kinds/rga";
import { assertArray } from "@goodstate/guards/assert-array";
import { assertObject } from "@goodstate/guards/assert-object";
import { isObject } from "@goodstate/guards/is-object";
import { array, boolean, object, string } from "@goodstate/schema";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createProjector } from "./create-projector";
import { Draft } from "./draft";
import { MapProjector } from "./map-projector";
import { ProjectionCache } from "./projection-cache";
import { RegisterProjector } from "./register-projector";

const at = (value: unknown, ...path: PropertyKey[]): unknown => {
	let current = value;

	for (const key of path) current = isObject(current) ? Reflect.get(current, key) : undefined;

	return current;
};

const item = (title: string) =>
	new GMap(
		{
			title: new LWWRegister(title, "title"),
			assignee: new GMap({ name: new LWWRegister("Ann", "name") }, "assignee"),
		},
		title,
	);

const fixtureSchema = object({
	items: array(object({ title: string(), assignee: object({ name: string() }) })),
	language: string(),
});

const fixture = () => {
	const items = new RGA([item("A"), item("B"), item("C")], "items");
	const root = new GMap({ items, language: new LWWRegister("en", "language") }, "root");
	const draft = new Draft(root, createProjector(fixtureSchema));

	return { items, root, draft };
};

describe("Draft", () => {
	afterEach(() => vi.restoreAllMocks());

	it("copies an entity tree independently and knows the entity behind each copy", () => {
		const tags = new RGA([new LWWRegister("red", "first")], "tags");
		const settings = new GMap({ tags }, "settings");
		const projector = createProjector(object({ tags: array(string()) }));
		const draft = new Draft(settings, projector);
		const copy = draft.value;

		expect(copy).toStrictEqual({ tags: ["red"] });

		assertObject(copy);
		assertArray(copy.tags);

		expect(draft.identify(copy)).toBe(settings);
		expect(draft.identify(copy.tags)).toBe(tags);
		expect(new Draft(settings, projector).value).not.toBe(copy);
	});

	it("knows the entity behind draft objects without exposing it", () => {
		const { items, root, draft } = fixture();
		const copy = draft.value;
		const list = at(copy, "items");
		const first = at(copy, "items", 0);

		assertObject(copy);
		assertObject(list);
		assertObject(first);

		expect(draft.identify(copy)).toBe(root);
		expect(draft.identify(list)).toBe(items);
		expect(draft.identify(first)).toBe(items.current[0]);
		expect(Reflect.ownKeys(first)).toStrictEqual(["title", "assignee"]);
		expect(draft.identify({ ...first })).toBeUndefined();
	});

	it("reads one item without reading the other items", () => {
		const { items, root, draft } = fixture();
		const lists = vi.spyOn(RGA.prototype, "current", "get");
		const maps = vi.spyOn(GMap.prototype, "get");

		expect(at(draft.value, "items", 1, "title")).toBe("B");
		expect(lists).toHaveBeenCalledOnce();
		expect(new Set(maps.mock.contexts)).toStrictEqual(new Set([root, items.current[1]]));
	});

	it("answers length without reading the list", () => {
		const { draft } = fixture();
		const lists = vi.spyOn(RGA.prototype, "current", "get");

		expect(at(draft.value, "items", "length")).toBe(3);
		expect(lists).not.toHaveBeenCalled();
	});

	it.each(["01", "-1", "1.0", "3"])("treats only canonical indexes below the length as items (%s)", (key) => {
		const { draft } = fixture();

		expect(at(draft.value, "items", key)).toBeUndefined();
	});

	it("returns the same item draft before and after the list fills", () => {
		const { draft } = fixture();
		const copy = draft.value;
		const first = at(copy, "items", 0);
		const list = at(copy, "items");

		assertObject(list);
		Object.keys(list);

		expect(at(copy, "items", 0)).toBe(first);
	});

	it("hands out item drafts, never entities, for items a filled list has not read", () => {
		const { items, draft } = fixture();
		const list = at(draft.value, "items");

		assertArray(list);
		Object.keys(list);

		const reads = [
			list[2],
			[...list][1],
			list.slice(0)[0],
			Object.getOwnPropertyDescriptor(list, "1")?.value,
			Object.values(list)[2],
		];

		for (const value of reads) {
			expect(Entity.is(value)).toBe(false);
			assertObject(value);
			expect(draft.identify(value)).toBeDefined();
		}

		expect(draft.identify(list[2] ?? {})).toBe(items.current[2]);
		expect(list.slice(0)).toStrictEqual(["A", "B", "C"].map((title) => ({ title, assignee: { name: "Ann" } })));
	});

	it("resolves an unread item of a filled list to its draft", () => {
		const { items, draft } = fixture();
		const list = at(draft.value, "items");

		draft.fill(items);

		const placeholder = at(draft.inspect(list)?.target, 1);

		expect(Entity.is(placeholder)).toBe(true);

		const resolved = draft.resolve(placeholder, list, 1);

		expect(Entity.is(resolved)).toBe(false);
		assertObject(resolved);
		expect(draft.identify(resolved)).toBe(items.current[1]);
		expect(resolved).toStrictEqual({ title: "B", assignee: { name: "Ann" } });
	});

	it("resolves a plain value to itself", () => {
		const { draft } = fixture();
		const value = { title: "A" };

		expect(draft.resolve(value, { item: value }, "item")).toBe(value);
		expect(draft.resolve("A", ["A"], 0)).toBe("A");
	});

	it("tells a write to an item apart from a write to its list", () => {
		const { draft } = fixture();
		const list = at(draft.value, "items");

		assertArray(list);

		const found = list.find((entry) => at(entry, "title") === "B");

		assertObject(found);
		Reflect.set(found, "title", "Bo");

		expect(draft.inspect(list)).toMatchObject({ dirty: true, written: false, changed: [draft.inspect(found)] });

		Reflect.set(list, list.length, { title: "D", assignee: { name: "Ann" } });

		expect(draft.inspect(list)?.written).toBe(true);
	});

	it("keeps fields named like inherited properties as own properties", () => {
		const root = new GMap({ constructor: new LWWRegister("c"), toString: new LWWRegister("t") });
		const value = new Draft(root, createProjector(object({ constructor: string(), toString: string() }))).value;

		assertObject(value);
		const toString = Object.getOwnPropertyDescriptor(Object.prototype, "toString");

		// oxlint-disable-next-line eslint/no-extend-native
		Object.defineProperty(Object.prototype, "toString", { writable: false });
		let keys: string[] = [];

		try {
			keys = Object.keys(value);
		} finally {
			// oxlint-disable-next-line eslint/no-extend-native
			if (toString) Object.defineProperty(Object.prototype, "toString", toString);
		}

		expect(keys).toStrictEqual(["constructor", "toString"]);
		expect(Object.getOwnPropertyDescriptor(value, "toString")?.value).toBe("t");
	});

	it("keeps a __proto__ field as an own property", () => {
		const root = new GMap({ ["__proto__"]: new LWWRegister("saved") });
		const value = new Draft(root, createProjector(object({ ["__proto__"]: string() }))).value;

		assertObject(value);
		expect(Object.hasOwn(value, "__proto__")).toBe(true);
		expect(Object.getOwnPropertyDescriptor(value, "__proto__")?.value).toBe("saved");
	});

	it("hides undeclared fields in a nested object", () => {
		const schema = object({ settings: object({ language: string() }) });
		const settings = new GMap({ language: new LWWRegister("en"), theme: new LWWRegister("dark") });
		const root = new GMap({ settings });
		const value = new Draft(root, createProjector(schema)).value;

		expect(at(value, "settings", "language")).toBe("en");
		expect(Object.keys(at(value, "settings") ?? {})).toStrictEqual(["language"]);
	});

	it("shows a declared __proto__ field and hides an undeclared one", () => {
		const declared = new GMap({ ["__proto__"]: new LWWRegister("saved") });
		const shown = new Draft(declared, createProjector(object({ ["__proto__"]: string() }))).value;

		assertObject(shown);
		expect(Object.getOwnPropertyDescriptor(shown, "__proto__")?.value).toBe("saved");
		expect(Object.getPrototypeOf(shown)).toBe(Object.prototype);

		const undeclared = new GMap({ title: new LWWRegister("A"), ["__proto__"]: new LWWRegister("hidden") });
		const hidden = new Draft(undeclared, createProjector(object({ title: string() }))).value;

		assertObject(hidden);
		expect(Object.hasOwn(hidden, "__proto__")).toBe(false);
		expect(Object.keys(hidden)).toStrictEqual(["title"]);
	});

	it("behaves like plain data", () => {
		const { draft } = fixture();
		const copy = draft.value;
		const plain = {
			items: ["A", "B", "C"].map((title) => ({ title, assignee: { name: "Ann" } })),
			language: "en",
		};

		expect(copy).toStrictEqual(plain);
		expect(Array.isArray(at(copy, "items"))).toBe(true);
		expect(JSON.parse(JSON.stringify(copy))).toStrictEqual(plain);
	});

	it("marks a written object and its ancestors, not its siblings", () => {
		const { draft } = fixture();
		const copy = draft.value;
		const assignee = at(copy, "items", 1, "assignee");

		assertObject(assignee);
		Reflect.set(assignee, "name", "Bo");

		for (const value of [assignee, at(copy, "items", 1), at(copy, "items"), copy]) {
			expect(draft.inspect(value)?.dirty).toBe(true);
		}

		expect(draft.inspect(at(copy, "items", 0))?.dirty).toBe(false);
	});

	it("copies object-valued registers shallowly", () => {
		const meta = new LWWRegister({ tags: ["a"] }, "meta");
		const cache = new ProjectionCache();
		const projector = new MapProjector(new Map([["meta", new RegisterProjector(cache)]]), cache);
		const draft = new Draft(new GMap({ meta }, "root"), projector);
		const copy = draft.value;

		expect(at(copy, "meta")).not.toBe(meta.current);
		expect(at(copy, "meta")).toStrictEqual({ tags: ["a"] });
	});

	it("reads a primitive field without filling its object", () => {
		const { draft } = fixture();
		const first = at(draft.value, "items", 0);

		expect(at(first, "title")).toBe("A");
		expect(draft.inspect(first)?.filled).toBe(false);
	});

	it("reads a null field without filling its object", () => {
		const cache = new ProjectionCache();
		const projector = new MapProjector(new Map([["note", new RegisterProjector(cache)]]), cache);
		const draft = new Draft(new GMap({ note: new LWWRegister(null, "note") }, "root"), projector);

		expect(at(draft.value, "note")).toBeNull();
		expect(draft.inspect(draft.value)?.filled).toBe(false);
	});

	it("lists every field after a primitive read", () => {
		const { draft } = fixture();
		const first = at(draft.value, "items", 0);

		at(first, "title");

		assertObject(first);
		expect(Object.keys(first)).toStrictEqual(["title", "assignee"]);
		expect("assignee" in first).toBe(true);
		expect(JSON.parse(JSON.stringify(first))).toStrictEqual({ title: "A", assignee: { name: "Ann" } });
	});

	it("lists fields in schema order after reading a later field", () => {
		const root = new GMap({ title: new LWWRegister("A", "title"), note: new LWWRegister("a", "note") }, "root");
		const value = new Draft(root, createProjector(object({ title: string(), note: string() }))).value;

		expect(at(value, "note")).toBe("a");
		assertObject(value);
		expect(Object.keys(value)).toStrictEqual(["title", "note"]);
	});

	it("returns the same copy of an object-valued register on every read", () => {
		const meta = new LWWRegister({ tags: ["a"] }, "meta");
		const cache = new ProjectionCache();
		const projector = new MapProjector(new Map([["meta", new RegisterProjector(cache)]]), cache);
		const draft = new Draft(new GMap({ meta }, "root"), projector);

		expect(at(draft.value, "meta")).toBe(at(draft.value, "meta"));
		expect(draft.inspect(draft.value)?.filled).toBe(true);
	});

	it("reads a declared __proto__ field through the fast path", () => {
		const root = new GMap({ ["__proto__"]: new LWWRegister("saved") });
		const value = new Draft(root, createProjector(object({ ["__proto__"]: string() }))).value;

		expect(at(value, "__proto__")).toBe("saved");
		assertObject(value);
		expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
		expect(Object.keys(value)).toStrictEqual(["__proto__"]);
		expect(Object.getOwnPropertyDescriptor(value, "__proto__")?.value).toBe("saved");
	});

	it("marks an object written after a primitive read", () => {
		const { draft } = fixture();
		const copy = draft.value;
		const first = at(copy, "items", 0);

		at(first, "title");
		assertObject(first);
		Reflect.set(first, "title", "B");

		expect(draft.inspect(first)?.written).toBe(true);

		for (const value of [first, at(copy, "items"), copy]) {
			expect(draft.inspect(value)?.dirty).toBe(true);
		}

		expect(at(first, "title")).toBe("B");
	});

	it("keeps an in-place edit to an object-valued register", () => {
		const meta = new LWWRegister({ tags: ["a"] }, "meta");
		const cache = new ProjectionCache();
		const projector = new MapProjector(new Map([["meta", new RegisterProjector(cache)]]), cache);
		const draft = new Draft(new GMap({ meta }, "root"), projector);
		const copy = at(draft.value, "meta");

		assertObject(copy);
		Reflect.set(copy, "owner", "Ann");

		expect(at(draft.value, "meta")).toStrictEqual({ tags: ["a"], owner: "Ann" });
		expect(meta.current).toStrictEqual({ tags: ["a"] });
	});

	it("reads an undeclared key as undefined", () => {
		const undeclared = new GMap({ title: new LWWRegister("A"), theme: new LWWRegister("dark") });
		const value = new Draft(undeclared, createProjector(object({ title: string() }))).value;

		expect(at(value, "theme")).toBeUndefined();
		assertObject(value);
		expect(Object.keys(value)).toStrictEqual(["title"]);
	});

	it("fills an unfilled draft when its entity is filled", () => {
		const { items, draft } = fixture();
		const list = at(draft.value, "items");

		draft.fill(items);
		items.current = [...items.current, item("D")];

		expect(at(list, "length")).toBe(3);
	});

	it("fills only its own objects", () => {
		const { items, root, draft: outer } = fixture();
		const outerItems = at(outer.value, "items");
		const inner = new Draft(root, createProjector(fixtureSchema));

		at(inner.value, "items");
		inner.fill(items);

		expect(outer.inspect(outerItems)?.filled).toBe(false);
	});

	it("does not recognize objects of another draft", () => {
		const { root, draft } = fixture();
		const other = new Draft(root, createProjector(fixtureSchema));

		expect(draft.inspect(other.value)).toBeUndefined();
	});

	it("does not write through to its entity", () => {
		const { root, draft } = fixture();
		const copy = draft.value;

		assertObject(copy);

		expect(() => Reflect.set(copy, "language", "cs")).not.toThrow();
		expect(root.get("language")?.current).toBe("en");
	});

	it("keeps an unread item and list readable after they are frozen", () => {
		const { draft } = fixture();
		const copy = draft.value;
		const list = at(copy, "items");
		const first = at(copy, "items", 0);

		assertObject(list);
		assertObject(first);
		Object.freeze(first);
		Object.freeze(list);

		expect(at(first, "title")).toBe("A");
		expect(at(list, "length")).toBe(3);
		expect(Object.isFrozen(first)).toBe(true);
	});

	it("hides undeclared fields from a draft", () => {
		const schema = object({ title: string() });
		const root = new GMap({ title: new LWWRegister("Ticket"), secret: new LWWRegister("hidden") });
		const value = new Draft(root, createProjector(schema)).value;

		assertObject(value);
		expect(Object.keys(value)).toStrictEqual(["title"]);
		expect("secret" in value).toBe(false);
		expect(at(value, "secret")).toBeUndefined();
		expect(Object.getOwnPropertyDescriptor(value, "secret")).toBeUndefined();
		expect({ ...value }).toStrictEqual({ title: "Ticket" });
	});

	it("hides undeclared fields on list items in a draft", () => {
		const schema = object({ tickets: array(object({ title: string() })) });
		const ticket = new GMap({ title: new LWWRegister("A"), secret: new LWWRegister("hidden") });
		const root = new GMap({ tickets: new RGA([ticket]) });
		const draft = new Draft(root, createProjector(schema)).value;

		expect(Object.keys(at(draft, "tickets", 0) ?? {})).toStrictEqual(["title"]);
	});

	it("fills a deferred child that nothing has read", () => {
		const { items, draft } = fixture();
		const copy = draft.value;

		assertObject(copy);
		expect("items" in copy).toBe(true);
		draft.fill(items);
		items.current = [...items.current, item("D")];

		expect(at(copy, "items", "length")).toBe(3);
	});

	it("hides undeclared fields in a tracker created by fill", () => {
		const root = new GMap({
			settings: new GMap({ language: new LWWRegister("en"), theme: new LWWRegister("dark") }),
		});
		const projector = createProjector(object({ settings: object({ language: string() }) }));
		const draft = new Draft(root, projector);
		const copy = draft.value;
		const settings = root.get("settings");

		assertObject(copy);
		expect("settings" in copy).toBe(true);
		Entity.assert(settings);
		draft.fill(settings);
		GMap.assert(settings);
		settings.get("language")?.set(() => "cs");

		expect(at(copy, "settings", "language")).toBe("en");
		expect(Object.keys(at(copy, "settings") ?? {})).toStrictEqual(["language"]);
	});

	it("ignores fill for an entity the draft never handed out", () => {
		const { draft } = fixture();
		const { items: stranger } = fixture();

		expect(() => draft.fill(stranger)).not.toThrow();
	});

	it("leaves out a declared field the entity doesn't have", () => {
		const root = new GMap({ title: new LWWRegister("A") });
		const value = new Draft(root, createProjector(object({ title: string(), done: boolean() }))).value;

		assertObject(value);
		expect(Object.keys(value)).toStrictEqual(["title"]);
	});

	it("throws when the root entity has the wrong kind", () => {
		expect(() => new Draft(new RGA([]), createProjector(object({ title: string() })))).toThrow(EntityMismatchError);
	});
});
