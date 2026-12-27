import { Entity } from "@goodstate/entities/entity";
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

	it("reads one item without filling its list or reading the other items", () => {
		const { items, root, draft } = fixture();
		const lists = vi.spyOn(RGA.prototype, "current", "get");
		const maps = vi.spyOn(GMap.prototype, "get");

		expect(at(draft.value, "items", 1, "title")).toBe("B");
		expect(lists).toHaveBeenCalledOnce();
		expect(new Set(maps.mock.contexts)).toStrictEqual(new Set([root, items.current[1]]));
		expect(draft.inspect(at(draft.value, "items"))?.filled).toBe(false);
	});

	it("answers length without reading the list", () => {
		const { draft } = fixture();
		const lists = vi.spyOn(RGA.prototype, "current", "get");

		expect(at(draft.value, "items", "length")).toBe(3);
		expect(lists).not.toHaveBeenCalled();
	});

	it("does not treat a non-canonical index as an item", () => {
		const { draft } = fixture();

		expect(at(draft.value, "items", "01")).toBeUndefined();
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
		draft.fill(items);

		for (const value of [Object.getOwnPropertyDescriptor(list, "1")?.value, list[2]]) {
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

	it("reads a primitive field without filling its object", () => {
		const { draft } = fixture();
		const first = at(draft.value, "items", 0);

		expect(at(first, "title")).toBe("A");
		expect(draft.inspect(first)?.filled).toBe(false);
	});

	it("lists every field in schema order after reading a later field", () => {
		const root = new GMap({ title: new LWWRegister("A", "title"), note: new LWWRegister("a", "note") }, "root");
		const value = new Draft(root, createProjector(object({ title: string(), note: string() }))).value;

		expect(at(value, "note")).toBe("a");
		assertObject(value);
		expect(Object.keys(value)).toStrictEqual(["title", "note"]);
		expect(value).toStrictEqual({ title: "A", note: "a" });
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
		const first = at(draft.value, "items", 0);

		at(first, "title");
		assertObject(first);
		Reflect.set(first, "title", "B");

		expect(draft.inspect(first)?.written).toBe(true);
		expect(at(first, "title")).toBe("B");
	});

	it.each([
		{ kind: "object", stored: { tags: ["a"] }, key: "owner", edited: { tags: ["a"], owner: "Ann" } },
		{ kind: "array", stored: ["a"], key: "1", edited: ["a", "Ann"] },
	])("keeps an in-place edit to an $kind-valued register in the draft", ({ stored, key, edited }) => {
		const meta = new LWWRegister<unknown>(structuredClone(stored), "meta");
		const cache = new ProjectionCache();
		const projector = new MapProjector(new Map([["meta", new RegisterProjector(cache)]]), cache);
		const draft = new Draft(new GMap({ meta }, "root"), projector);
		const copy = at(draft.value, "meta");

		assertObject(copy);
		Reflect.set(copy, key, "Ann");

		expect(at(draft.value, "meta")).toStrictEqual(edited);
		expect(meta.current).toStrictEqual(stored);
	});

	it("fills an unfilled draft when its entity is filled", () => {
		const { items, draft } = fixture();
		const list = at(draft.value, "items");

		draft.fill(items);
		items.current = [...items.current, item("D")];

		expect(at(list, "length")).toBe(3);
	});

	it("does not recognize objects of another draft", () => {
		const { root, draft } = fixture();
		const other = new Draft(root, createProjector(fixtureSchema));

		expect(draft.inspect(other.value)).toBeUndefined();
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

		expect(at(value, "secret")).toBeUndefined();
		assertObject(value);
		expect(Object.keys(value)).toStrictEqual(["title"]);
		expect("secret" in value).toBe(false);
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
});
