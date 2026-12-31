import { Schema, type Shape } from "@goodstate/schema";
import { ArrayShape } from "@goodstate/schema/array-shape";
import { ObjectShape } from "@goodstate/schema/object-shape";
import { ScalarShape } from "@goodstate/schema/scalar-shape";

import { SchemaUnsupportedError } from "../errors/schema-unsupported-error";
import { ListReconciler } from "./list-reconciler";
import { MapReconciler } from "./map-reconciler";
import type { Reconciler } from "./reconciler";
import { RegisterReconciler } from "./register-reconciler";

/** Builds the reconciler tree of a store's schema. */
export function createReconciler(schema: Schema): MapReconciler;
/** Builds a reconciler that writes an object shape into a `GMap`. */
export function createReconciler(schema: ObjectShape<Record<string, Shape>>): MapReconciler;
/** Builds a reconciler that writes an array shape into an `RGA`. */
export function createReconciler(schema: ArrayShape<Shape>): ListReconciler;
/** Builds a reconciler that writes a scalar shape into an `LWWRegister`. */
export function createReconciler(schema: ScalarShape<unknown>): RegisterReconciler;
/** Builds the reconciler of a built-in shape, throwing {@link SchemaUnsupportedError} for any other shape. */
export function createReconciler(schema: Shape): Reconciler;
export function createReconciler(schema: Schema | Shape): Reconciler {
	if (Schema.is(schema) || ObjectShape.is(schema)) {
		const fields = new Map<string, Reconciler>();

		for (const name in schema.properties) {
			fields.set(name, createReconciler(schema.properties[name]));
		}

		return new MapReconciler(fields);
	}

	if (ArrayShape.is(schema)) {
		const items = createReconciler(schema.items);

		return new ListReconciler(items);
	}

	if (ScalarShape.is(schema)) return new RegisterReconciler(schema);

	throw new SchemaUnsupportedError(schema.type);
}
