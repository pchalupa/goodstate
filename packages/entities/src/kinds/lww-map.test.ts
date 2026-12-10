import { Time } from "@goodstate/time";
import { describe, expect, it, vi } from "vitest";

import { Codec } from "../codec";
import { EntityMismatchError } from "../errors/entity-mismatch-error";
import { LWWMap } from "./lww-map";
import { LWWRegister } from "./lww-register";

describe("LWWMap", () => {
	it("guards a map", () => {
		expect(LWWMap.is(new LWWMap({ title: new LWWRegister("Ticket") }))).toBeTruthy();
		expect(LWWMap.is(new LWWRegister("value"))).toBeFalsy();
		expect(LWWMap.is({ key: "key", current: {} })).toBeFalsy();
		expect(LWWMap.is(undefined)).toBeFalsy();
		expect(LWWMap.is(null)).toBeFalsy();
	});

	it("asserts a map", () => {
		expect(() => LWWMap.assert(new LWWMap({ title: new LWWRegister("Ticket") }))).not.toThrow();
		expect(() => LWWMap.assert(new LWWRegister("value"))).toThrow(EntityMismatchError);
		expect(() => LWWMap.assert({ key: "key", current: {} })).toThrow(EntityMismatchError);
		expect(() => LWWMap.assert(undefined)).toThrow(EntityMismatchError);
		expect(() => LWWMap.assert(null)).toThrow(EntityMismatchError);
	});

	it("derives by replacing fields and leaving out the ones the transform drops", () => {
		const title = new LWWRegister(1, "title");
		const map = new LWWMap(
			{ title: new LWWRegister("Ticket", "title"), extra: new LWWRegister(true, "extra") },
			"item",
		);

		const copy = map.derive((_field, name) => (name === "title" ? title : undefined));

		expect(copy.key).toBe("item");
		expect(copy.current).toStrictEqual({ title });
		expect(title.delegate).toBe(copy);
	});

	it("rejects mutating its fields in place", () => {
		const map = new LWWMap<Record<string, LWWRegister<string>>>({ title: new LWWRegister("Ticket") });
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

		const map = new LWWMap(fields);

		expect(map.current).not.toBe(fields);
		expect(Object.isFrozen(fields)).toBe(false);
	});

	it("replaces a field by assigning current and returns new fields", () => {
		const previous = new LWWRegister("Ticket");
		const next = new LWWRegister("Task");
		const map = new LWWMap({ title: previous, done: new LWWRegister(false) });
		const fields = map.current;

		map.current = { ...map.current, title: next };

		expect(map.current).not.toBe(fields);
		expect(Object.isFrozen(map.current)).toBe(true);
		expect(map.get("title")).toBe(next);
		expect(next.delegate).toBe(map);
		expect(previous.delegate).toBeUndefined();
	});

	it("encodes a __proto__ field as an own field", () => {
		const { data } = new LWWMap({ ["__proto__"]: new LWWRegister("value") }).encode();

		expect(Object.getPrototypeOf(data)).toBe(Object.prototype);
		expect(Object.hasOwn(data, "__proto__")).toBe(true);
	});

	it("decodes a __proto__ field as an own field", () => {
		const encoded = JSON.parse(JSON.stringify(new LWWMap({ ["__proto__"]: new LWWRegister("value") }).encode()));
		const decoded = LWWMap.decode(encoded, new Codec());

		expect(Object.getPrototypeOf(decoded.current)).toBe(Object.prototype);
		expect(decoded.get("__proto__")?.current).toBe("value");
	});

	it("derives a __proto__ field as an own field", () => {
		const field = new LWWRegister("value");
		const copy = new LWWMap({ ["__proto__"]: field }).derive((child) => child);

		expect(Object.getPrototypeOf(copy.current)).toBe(Object.prototype);
		expect(copy.get("__proto__")).toBe(field);
		expect(field.delegate).toBe(copy);
	});

	it("serializes map", () => {
		const map = new LWWMap({ name: new LWWRegister("John"), address: new LWWMap({ city: new LWWRegister("Prague") }) });

		expect(JSON.stringify(map)).toMatchInlineSnapshot(`"{"name":"John","address":{"city":"Prague"}}"`);
	});

	it("encodes its fields", () => {
		const name = new LWWRegister("John", "name");
		const map = new LWWMap({ name }, "person");

		expect(map.encode()).toStrictEqual({ key: "person", data: { name: name.encode() }, metadata: { kind: "LWWMap" } });
	});

	it("writes values through set", () => {
		const map = new LWWMap({ name: new LWWRegister("John"), age: new LWWRegister(30) });

		map.set((current) => ({ ...current, name: new LWWRegister("Jane") }));

		expect(map.current.name.current).toBe("Jane");
		expect(map.current.age.current).toBe(30);
	});

	it("exclude remote‐only keys when merging", () => {
		const a = new LWWMap({ foo: new LWWRegister("a") });
		const b = new LWWMap({ foo: new LWWRegister("b"), bar: new LWWRegister(1) });

		const result = a.merge(b);

		expect(result.current.foo.current).toBe("b");
		expect("bar" in result.current).toBeFalsy();
	});

	it("reports a field change with the field as child", () => {
		const name = new LWWRegister("John");
		const map = new LWWMap({ name });
		const delegate = { entityDidChange: vi.fn() };

		map.delegate = delegate;
		name.current = "Jane";

		expect(delegate.entityDidChange).toHaveBeenCalledExactlyOnceWith(map, name);
		expect(map.revision).toBe(1);
	});

	it("detaches a replaced field", () => {
		const old = new LWWRegister("John");
		const next = new LWWRegister("Jane");
		const map = new LWWMap({ name: old });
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
		const map = new LWWMap({ name: local });
		const delegate = { entityDidChange: vi.fn() };

		map.delegate = delegate;
		map.merge(new LWWMap({ name: new LWWRegister("new", "name") }));

		expect(delegate.entityDidChange).toHaveBeenCalledExactlyOnceWith(map, local);
	});

	it("returns a field entity by name", () => {
		const title = new LWWRegister("Ticket", "title");
		const map = new LWWMap({ title }, "item-1");

		expect(map.get("title")).toBe(title);
		expect(map.get("missing")).toBeUndefined();
	});

	it("holds the fields it was given by identity", () => {
		const name = new LWWRegister("Ada");
		const age = new LWWRegister(36);
		const map = new LWWMap({ name, age });

		expect(map.holds({ name })).toBe(true);
		expect(map.holds({ name, age })).toBe(true);
		expect(map.holds({ name: new LWWRegister("Ada", name.key) })).toBe(false);
	});

	it("keeps its fields and revision when assigned the fields it holds", () => {
		const name = new LWWRegister("Ada");
		const map = new LWWMap({ name });
		const before = map.current;
		const delegate = { entityDidChange: vi.fn() };

		map.delegate = delegate;
		map.current = { name };

		expect(map.current).toBe(before);
		expect(map.revision).toBe(0);
		expect(name.delegate).toBe(map);
		expect(delegate.entityDidChange).not.toHaveBeenCalled();
	});
});
