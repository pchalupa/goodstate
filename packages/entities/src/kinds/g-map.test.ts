import { Time } from "@goodstate/time";
import { describe, expect, it, vi } from "vitest";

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
		expect(GMap.is({ key: "key", current: {} })).toBeFalsy();
		expect(GMap.is(undefined)).toBeFalsy();
		expect(GMap.is(null)).toBeFalsy();
	});

	it("asserts a map", () => {
		expect(() => GMap.assert(new GMap({ title: new LWWRegister("Ticket") }))).not.toThrow();
		expect(() => GMap.assert(new LWWRegister("value"))).toThrow(EntityMismatchError);
		expect(() => GMap.assert({ key: "key", current: {} })).toThrow(EntityMismatchError);
		expect(() => GMap.assert(undefined)).toThrow(EntityMismatchError);
		expect(() => GMap.assert(null)).toThrow(EntityMismatchError);
	});

	it("derives by replacing fields and leaving out the ones the transform drops", () => {
		const title = new LWWRegister(1, "title");
		const map = new GMap({ title: new LWWRegister("Ticket", "title"), extra: new LWWRegister(true, "extra") }, "item");

		const derived = map.derive((_field, name) => (name === "title" ? title : undefined));

		expect(derived.key).toBe("item");
		expect(derived.current).toStrictEqual({ title });
		expect(title.delegate).toBe(derived);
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

	it("replaces a field by assigning current and returns new fields", () => {
		const previous = new LWWRegister("Ticket");
		const next = new LWWRegister("Task");
		const map = new GMap({ title: previous, done: new LWWRegister(false) });
		const fields = map.current;

		map.current = { ...map.current, title: next };

		expect(map.current).not.toBe(fields);
		expect(Object.isFrozen(map.current)).toBe(true);
		expect(map.get("title")).toBe(next);
		expect(next.delegate).toBe(map);
		expect(previous.delegate).toBeUndefined();
	});

	it("encodes a __proto__ field as an own field", () => {
		const { data } = new GMap({ ["__proto__"]: new LWWRegister("value") }).encode();

		expect(Object.getPrototypeOf(data)).toBe(Object.prototype);
		expect(Object.hasOwn(data, "__proto__")).toBe(true);
	});

	it("decodes a __proto__ field as an own field", () => {
		const encoded = JSON.parse(JSON.stringify(new GMap({ ["__proto__"]: new LWWRegister("value") }).encode()));
		const decoded = GMap.decode(encoded, new Codec());

		expect(Object.getPrototypeOf(decoded.current)).toBe(Object.prototype);
		expect(decoded.get("__proto__")?.current).toBe("value");
	});

	it("derives a __proto__ field as an own field", () => {
		const field = new LWWRegister("value");
		const derived = new GMap({ ["__proto__"]: field }).derive((child) => child);

		expect(Object.getPrototypeOf(derived.current)).toBe(Object.prototype);
		expect(derived.get("__proto__")).toBe(field);
		expect(field.delegate).toBe(derived);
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

	it("writes values through set", () => {
		const map = new GMap({ name: new LWWRegister("John"), age: new LWWRegister(30) });

		map.set((current) => ({ ...current, name: new LWWRegister("Jane") }));

		expect(map.current.name.current).toBe("Jane");
		expect(map.current.age.current).toBe(30);
	});

	it("adopts remote-only fields", () => {
		const owner = new LWWRegister("Ada", "owner");
		const local = new GMap<Record<string, Entity>>({ title: new LWWRegister("Draft", "title", Time.epoch()) });

		local.merge(new GMap({ title: new LWWRegister("Final", "title"), owner }));

		expect(local.get("title")?.current).toBe("Final");
		expect(local.get("owner")).toBe(owner);
		expect(owner.delegate).toBe(local);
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

	it("changes nothing when merged with itself or the same remote twice", () => {
		const delegate = { entityDidChange: vi.fn() };
		const map = new GMap<Record<string, Entity>>({ title: new LWWRegister("Draft", "title") });
		const remote = new GMap<Record<string, Entity>>({
			title: new LWWRegister("Draft", "title"),
			owner: new LWWRegister("Ada", "owner"),
		});

		map.delegate = delegate;
		map.merge(map);
		map.merge(remote);
		delegate.entityDidChange.mockClear();
		map.merge(remote);

		expect(delegate.entityDidChange).not.toHaveBeenCalled();
	});

	it("changes nothing when merged with fresh copies of the same remote twice", () => {
		const delegate = { entityDidChange: vi.fn() };
		const map = new GMap<Record<string, Entity>>({ title: new LWWRegister("Draft", "title", at(1)) }, "map");
		const remote = new GMap<Record<string, Entity>>(
			{ title: new LWWRegister("Final", "title", at(2)), owner: new LWWRegister("Ada", "owner", at(1)) },
			"map",
		);

		map.delegate = delegate;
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

	it("reports an adopted field's later changes", () => {
		const owner = new LWWRegister("Ada", "owner");
		const local = new GMap<Record<string, Entity>>({});
		const delegate = { entityDidChange: vi.fn() };

		local.merge(new GMap({ owner }));
		local.delegate = delegate;
		owner.current = "Bob";

		expect(delegate.entityDidChange).toHaveBeenCalledExactlyOnceWith(local, owner);
	});

	it("adopts a remote-only __proto__ field as an own field", () => {
		const local = new GMap<Record<string, Entity>>({});

		local.merge(new GMap({ ["__proto__"]: new LWWRegister("value") }));

		expect(Object.getPrototypeOf(local.current)).toBe(Object.prototype);
		expect(local.get("__proto__")?.current).toBe("value");
	});

	it("encodes with the GMap kind", () => {
		expect(new GMap({}, "map").encode().metadata.kind).toBe("GMap");
	});

	it("reports a field change with the field as child", () => {
		const name = new LWWRegister("John");
		const map = new GMap({ name });
		const delegate = { entityDidChange: vi.fn() };

		map.delegate = delegate;
		name.current = "Jane";

		expect(delegate.entityDidChange).toHaveBeenCalledExactlyOnceWith(map, name);
		expect(map.revision).toBe(1);
	});

	it("detaches a replaced field", () => {
		const old = new LWWRegister("John");
		const next = new LWWRegister("Jane");
		const map = new GMap({ name: old });
		const delegate = { entityDidChange: vi.fn() };

		map.current = { name: next };
		map.delegate = delegate;
		old.current = "Ignored";
		next.current = "Seen";

		expect(old.delegate).toBeUndefined();
		expect(delegate.entityDidChange).toHaveBeenCalledExactlyOnceWith(map, next);
	});

	it("forwards a field merge that the remote wins", () => {
		const local = new LWWRegister("old", "name", Time.epoch());
		const map = new GMap({ name: local });
		const delegate = { entityDidChange: vi.fn() };

		map.delegate = delegate;
		map.merge(new GMap({ name: new LWWRegister("new", "name") }));

		expect(delegate.entityDidChange).toHaveBeenCalledExactlyOnceWith(map, local);
	});

	it("returns a field entity by name", () => {
		const title = new LWWRegister("Ticket", "title");
		const map = new GMap({ title }, "item-1");

		expect(map.get("title")).toBe(title);
		expect(map.get("missing")).toBeUndefined();
	});
});
