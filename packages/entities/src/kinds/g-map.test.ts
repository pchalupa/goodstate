import { Time } from "@goodstate/time";
import { describe, expect, expectTypeOf, it, vi } from "vitest";

import { Codec } from "../codec";
import type { Entity } from "../entity";
import { EntityMismatchError } from "../errors/entity-mismatch-error";
import { GMap } from "./g-map";
import { LWWRegister } from "./lww-register";
import { RGA } from "./rga";

describe("GMap", () => {
	const codec = new Codec();
	const at = (tick: number) => new Time(Date.UTC(2026, 0, 1), tick, "00000000-0000-4000-8000-000000000001");
	const copy = (map: GMap<Record<string, Entity>>) => {
		const decoded = codec.decode(JSON.parse(JSON.stringify(map.encode())));

		GMap.assert(decoded);

		return decoded;
	};

	it("guards a map", () => {
		expect(GMap.is(new GMap({ title: new LWWRegister("Ticket") }))).toBeTruthy();
		expect(GMap.is(new LWWRegister("value"))).toBeFalsy();
	});

	it("asserts a map", () => {
		expect(() => GMap.assert(new GMap({ title: new LWWRegister("Ticket") }))).not.toThrow();
		expect(() => GMap.assert(new LWWRegister("value"))).toThrow(new EntityMismatchError("GMap"));
	});

	it("names itself in Object.prototype.toString", () => {
		expect(new GMap({}).toString()).toBe("[object GMap]");
	});

	it("derives by replacing fields and leaving out the ones the transform drops", () => {
		const title = new LWWRegister(1, "title");
		const map = new GMap({ title: new LWWRegister("Ticket", "title"), extra: new LWWRegister(true, "extra") }, "item");

		const derived = map.derive((_field, name) => (name === "title" ? title : undefined));

		expect(derived.key).toBe("item");
		expect(derived.current).toStrictEqual({ title });
	});

	it("rejects mutating its fields in place", () => {
		const map = new GMap<Record<string, LWWRegister<string>>>({ title: new LWWRegister("Ticket") });
		const callback = vi.fn();

		map.delegate = { entityDidChange: callback };

		expect(Object.isFrozen(map.current)).toBe(true);
		expect(() => {
			map.current.title = new LWWRegister("Changed");
		}).toThrow(TypeError);
		expect(map.get("title")?.current).toBe("Ticket");
		expect(callback).not.toHaveBeenCalled();
	});

	it("does not freeze the fields it was created from", () => {
		const fields = { title: new LWWRegister("Ticket") };

		const map = new GMap(fields);

		expect(map.current).not.toBe(fields);
		expect(Object.isFrozen(fields)).toBe(false);
	});

	it("replaces a field by assigning current and reports the change", () => {
		const next = new LWWRegister("Task");
		const map = new GMap({ title: new LWWRegister("Ticket"), done: new LWWRegister(false) });
		const delegate = { entityDidChange: vi.fn() };

		map.delegate = delegate;
		map.current = { ...map.current, title: next };

		expect(Object.isFrozen(map.current)).toBe(true);
		expect(map.get("title")).toBe(next);
		expect(delegate.entityDidChange).toHaveBeenCalledExactlyOnceWith(map);
	});

	it("leaves the delegates of its fields alone", () => {
		const delegate = { entityDidChange: vi.fn() };
		const title = new LWWRegister("Ticket");
		const replaced = new LWWRegister(false);
		const replacement = new LWWRegister(true);
		const adopted = new LWWRegister("Ada");

		for (const field of [title, replaced, replacement, adopted]) field.delegate = delegate;

		const map = new GMap<Record<string, Entity>>({ title, done: replaced });

		map.current = { ...map.current, done: replacement };
		map.merge(new GMap({ owner: adopted }));

		expect(map.get("owner")).toBe(adopted);
		expect(title.delegate).toBe(delegate);
		expect(replaced.delegate).toBe(delegate);
		expect(replacement.delegate).toBe(delegate);
		expect(adopted.delegate).toBe(delegate);
	});

	it("keeps the other fields and adds a new one when assigning current", () => {
		const title = new LWWRegister("Ticket");
		const owner = new LWWRegister("Ada");
		const map = new GMap<Record<string, Entity>>({ title });

		map.current = { owner };

		expect(map.current).toStrictEqual({ title, owner });
	});

	it("round-trips a __proto__ field as an own field", () => {
		const encoded = new GMap({ ["__proto__"]: new LWWRegister("value") }).encode();

		expect(Object.getPrototypeOf(encoded.data)).toBe(Object.prototype);
		expect(Object.hasOwn(encoded.data, "__proto__")).toBe(true);

		const decoded = GMap.decode(JSON.parse(JSON.stringify(encoded)), new Codec());

		expect(Object.getPrototypeOf(decoded.current)).toBe(Object.prototype);
		expect(decoded.get("__proto__")?.current).toBe("value");
	});

	it("derives a __proto__ field as an own field", () => {
		const field = new LWWRegister("value");
		const derived = new GMap({ ["__proto__"]: field }).derive((child) => child);

		expect(Object.getPrototypeOf(derived.current)).toBe(Object.prototype);
		expect(derived.get("__proto__")).toBe(field);
	});

	it("serializes map", () => {
		const map = new GMap({ name: new LWWRegister("John"), address: new GMap({ city: new LWWRegister("Prague") }) });

		expect(JSON.stringify(map)).toMatchInlineSnapshot(`"{"name":"John","address":{"city":"Prague"}}"`);
	});

	it("encodes its fields", () => {
		const name = new LWWRegister("John", "name");
		const map = new GMap({ name }, "person");

		expect(map.encode()).toStrictEqual({ key: "person", data: { name: name.encode() }, metadata: { kind: "GMap" } });
	});

	it("types its kind as a literal", () => {
		const map = new GMap({ name: new LWWRegister("John") });

		expectTypeOf(map.kind).toEqualTypeOf<"GMap">();
		expectTypeOf(map.encode().metadata.kind).toEqualTypeOf<"GMap">();
	});

	it("adopts remote-only fields and reports the adoption once", () => {
		const owner = new LWWRegister("Ada", "owner");
		const reviewer = new LWWRegister("Bob", "reviewer");
		const local = new GMap<Record<string, Entity>>({});
		const delegate = { entityDidChange: vi.fn() };

		local.delegate = delegate;
		local.merge(new GMap({ owner, reviewer }));

		expect(local.get("owner")).toBe(owner);
		expect(local.get("reviewer")).toBe(reviewer);
		expect(Object.isFrozen(local.current)).toBe(true);
		expect(delegate.entityDidChange).toHaveBeenCalledExactlyOnceWith(local);
	});

	it("converges whichever replica merges first", () => {
		const a = new GMap<Record<string, Entity>>(
			{ title: new LWWRegister("A", "title", at(1)), done: new LWWRegister(true, "done", at(2)) },
			"map",
		);
		const b = new GMap<Record<string, Entity>>(
			{ title: new LWWRegister("B", "title", at(3)), owner: new LWWRegister("Ada", "owner", at(1)) },
			"map",
		);

		const ab = copy(a).merge(copy(b));
		const ba = copy(b).merge(copy(a));

		expect(JSON.parse(JSON.stringify(ab))).toStrictEqual(JSON.parse(JSON.stringify(ba)));
		expect(Object.keys(ab.current).toSorted()).toStrictEqual(["done", "owner", "title"]);
		expect(ab.get("title")?.current).toBe("B");
	});

	it("gives the same result however three merges are grouped", () => {
		const a = new GMap<Record<string, Entity>>({ x: new LWWRegister("a", "x", at(1)) }, "map");
		const b = new GMap<Record<string, Entity>>({}, "map");
		const c = new GMap<Record<string, Entity>>({ x: new LWWRegister("c", "x", at(2)) }, "map");

		const left = copy(a).merge(copy(b)).merge(copy(c));
		const right = copy(a).merge(copy(b).merge(copy(c)));

		expect(left.get("x")?.current).toBe("c");
		expect(left.get("x")?.current).toBe(right.get("x")?.current);
	});

	it("changes nothing when merged with itself or fresh copies of the same remote twice", () => {
		const delegate = { entityDidChange: vi.fn() };
		const map = new GMap<Record<string, Entity>>({ title: new LWWRegister("Draft", "title", at(1)) }, "map");
		const remote = new GMap<Record<string, Entity>>(
			{ title: new LWWRegister("Final", "title", at(2)), owner: new LWWRegister("Ada", "owner", at(1)) },
			"map",
		);

		map.delegate = delegate;
		map.merge(map);

		expect(delegate.entityDidChange).not.toHaveBeenCalled();

		map.merge(copy(remote));
		delegate.entityDidChange.mockClear();
		map.merge(copy(remote));

		expect(delegate.entityDidChange).not.toHaveBeenCalled();
	});

	it("leaves a field alone when the remote field has another kind", () => {
		const title = new LWWRegister("Draft", "title");
		const local = new GMap<Record<string, Entity>>({ title });

		expect(() => local.merge(new GMap({ title: new RGA([], "title") }))).not.toThrow();
		expect(local.get("title")).toBe(title);
		expect(title.current).toBe("Draft");
	});

	it("adopts a remote-only __proto__ field as an own field", () => {
		const local = new GMap<Record<string, Entity>>({});

		local.merge(new GMap({ ["__proto__"]: new LWWRegister("value") }));

		expect(Object.getPrototypeOf(local.current)).toBe(Object.prototype);
		expect(local.get("__proto__")?.current).toBe("value");
	});

	it("leaves a field change to the field's own delegate", () => {
		const name = new LWWRegister("John");
		const map = new GMap({ name });
		const delegate = { entityDidChange: vi.fn() };

		map.delegate = delegate;
		name.current = "Jane";

		expect(name.delegate).toBeUndefined();
		expect(delegate.entityDidChange).not.toHaveBeenCalled();
	});

	it("leaves a field merge that the remote wins to the field's own delegate", () => {
		const local = new LWWRegister("old", "name", Time.epoch());
		const map = new GMap({ name: local });
		const mapDelegate = { entityDidChange: vi.fn() };
		const fieldDelegate = { entityDidChange: vi.fn() };

		map.delegate = mapDelegate;
		local.delegate = fieldDelegate;
		map.merge(new GMap({ name: new LWWRegister("new", "name") }));

		expect(fieldDelegate.entityDidChange).toHaveBeenCalledExactlyOnceWith(local);
		expect(mapDelegate.entityDidChange).not.toHaveBeenCalled();
	});

	it("returns a field entity by name and nothing for an inherited name", () => {
		const title = new LWWRegister("Ticket", "title");
		const map = new GMap({ title }, "item-1");

		expect(map.get("title")).toBe(title);
		expect(map.get("toString")).toBeUndefined();
	});
});
