import { array, boolean, enumeration, number, object, Schema, string } from "@goodstate/schema";
import { describe, expect, expectTypeOf, it } from "vitest";

import { SchemaUnsupportedError } from "../errors/schema-unsupported-error";
import { StoreError } from "../errors/store-error";
import { createReconciler } from "./create-reconciler";
import type { ListReconciler } from "./list-reconciler";
import type { MapReconciler } from "./map-reconciler";
import type { RegisterReconciler } from "./register-reconciler";

describe("createReconciler", () => {
	it("throws a type error for an unsupported schema", () => {
		const schema = string();

		Object.setPrototypeOf(schema, Object.prototype);
		Reflect.set(schema, "type", "date");

		expect(() => createReconciler(schema)).toThrow(SchemaUnsupportedError);
		expect(() => createReconciler(schema)).toThrow(StoreError);
		expect(() => createReconciler(schema)).toThrow('Unsupported schema type "date".');
	});

	it("types the reconciler by the schema kind", () => {
		expectTypeOf(createReconciler(new Schema({ title: string() }))).toEqualTypeOf<MapReconciler>();
		expectTypeOf(createReconciler(object({ title: string() }))).toEqualTypeOf<MapReconciler>();
		expectTypeOf(createReconciler(array(object({ title: string() })))).toEqualTypeOf<ListReconciler>();
		expectTypeOf(createReconciler(string())).toEqualTypeOf<RegisterReconciler>();
		expectTypeOf(createReconciler(number())).toEqualTypeOf<RegisterReconciler>();
		expectTypeOf(createReconciler(boolean())).toEqualTypeOf<RegisterReconciler>();
		expectTypeOf(createReconciler(enumeration("todo", "done"))).toEqualTypeOf<RegisterReconciler>();
	});
});
