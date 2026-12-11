import type { Schema } from "@goodstate/schema";
import { ArraySchema } from "@goodstate/schema/array-schema";
import { BooleanSchema } from "@goodstate/schema/boolean-schema";
import { EnumerationSchema } from "@goodstate/schema/enumeration-schema";
import { NumberSchema } from "@goodstate/schema/number-schema";
import { ObjectSchema } from "@goodstate/schema/object-schema";
import { StringSchema } from "@goodstate/schema/string-schema";

import { SchemaUnsupportedError } from "../errors/schema-unsupported-error";
import { ListReconciler } from "./list-reconciler";
import { MapReconciler } from "./map-reconciler";
import type { Reconciler } from "./reconciler";
import { RegisterReconciler } from "./register-reconciler";

/** Maps schema types to reconcilers: object to `GMap`, array to `RGA`, everything else to `LWWRegister` */
export function createReconciler(schema: ObjectSchema<Record<string, Schema>>): MapReconciler;
export function createReconciler(schema: ArraySchema<Schema>): ListReconciler;
export function createReconciler(
	schema: StringSchema | NumberSchema | BooleanSchema | EnumerationSchema<readonly [string, ...string[]]>,
): RegisterReconciler;
export function createReconciler(schema: Schema): Reconciler;
export function createReconciler(schema: Schema): Reconciler {
	if (ObjectSchema.is(schema)) {
		const fields = new Map<string, Reconciler>();

		for (const name in schema.properties) {
			fields.set(name, createReconciler(schema.properties[name]));
		}

		return new MapReconciler(fields);
	}

	if (ArraySchema.is(schema)) {
		const items = createReconciler(schema.items);

		return new ListReconciler(items);
	}

	if (StringSchema.is(schema)) return new RegisterReconciler("");

	if (NumberSchema.is(schema)) return new RegisterReconciler(0);

	if (BooleanSchema.is(schema)) return new RegisterReconciler(false);

	if (EnumerationSchema.is(schema)) return new RegisterReconciler(schema.literals.at(0));

	throw new SchemaUnsupportedError(schema.type);
}
