import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { RGA } from "@goodstate/entities/kinds/rga";
import { array, boolean, enumeration, number, object, string } from "@goodstate/schema";
import { describe, expect, expectTypeOf, it } from "vitest";

import { SchemaUnsupportedError } from "../errors/schema-unsupported-error";
import { StoreError } from "../errors/store-error";
import { createReconciler } from "./create-reconciler";
import { ListReconciler } from "./list-reconciler";
import { MapReconciler } from "./map-reconciler";
import { RegisterReconciler } from "./register-reconciler";

describe("createReconciler", () => {
	it("creates a map reconciler for an object schema", () => {
		const reconciler = createReconciler(object({ title: string() }));

		expect(reconciler).toBeInstanceOf(MapReconciler);
		expect(reconciler.create(undefined, "root")).toBeInstanceOf(GMap);
	});

	it("creates a list reconciler for an array schema at the root", () => {
		const reconciler = createReconciler(array(string()));
		const entity = reconciler.create(["a", "b"], "tags");

		RGA.assert(entity);

		expect(reconciler).toBeInstanceOf(ListReconciler);
		expect(entity.current.map((item) => item.current)).toStrictEqual(["a", "b"]);
	});

	it.each([
		["string", string(), ""],
		["number", number(), 0],
		["boolean", boolean(), false],
		["enumeration", enumeration("todo", "done"), "todo"],
	])("creates a register reconciler with a default for a %s schema", (_name, schema, value) => {
		const reconciler = createReconciler(schema);
		const entity = reconciler.create(undefined, "field");

		expect(reconciler).toBeInstanceOf(RegisterReconciler);
		expect(entity).toBeInstanceOf(LWWRegister);
		expect(entity.current).toBe(value);
	});

	it("throws a type error for an unsupported schema", () => {
		const schema = string();

		Object.setPrototypeOf(schema, Object.prototype);
		Reflect.set(schema, "type", "date");

		expect(() => createReconciler(schema)).toThrow(SchemaUnsupportedError);
		expect(() => createReconciler(schema)).toThrow(StoreError);
		expect(() => createReconciler(schema)).toThrow('Unsupported schema type "date".');
	});

	it("types the reconciler by the schema kind", () => {
		expectTypeOf(createReconciler(object({ title: string() }))).toEqualTypeOf<MapReconciler>();
		expectTypeOf(createReconciler(array(object({ title: string() })))).toEqualTypeOf<ListReconciler>();
		expectTypeOf(createReconciler(string())).toEqualTypeOf<RegisterReconciler>();
		expectTypeOf(createReconciler(number())).toEqualTypeOf<RegisterReconciler>();
		expectTypeOf(createReconciler(boolean())).toEqualTypeOf<RegisterReconciler>();
		expectTypeOf(createReconciler(enumeration("todo", "done"))).toEqualTypeOf<RegisterReconciler>();
	});
});
