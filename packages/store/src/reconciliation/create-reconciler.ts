import { Schema, type Shape } from "@goodstate/schema";
import { ArrayShape } from "@goodstate/schema/array-shape";
import { BooleanShape } from "@goodstate/schema/boolean-shape";
import { EnumerationShape } from "@goodstate/schema/enumeration-shape";
import { NumberShape } from "@goodstate/schema/number-shape";
import { ObjectShape } from "@goodstate/schema/object-shape";
import { StringShape } from "@goodstate/schema/string-shape";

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
/** Builds a scalar shape's reconciler, defaulting to `""`, `0`, `false` or the first literal. */
export function createReconciler(
	schema: StringShape | NumberShape | BooleanShape | EnumerationShape<readonly [string, ...string[]]>,
): RegisterReconciler;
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

	if (StringShape.is(schema)) return new RegisterReconciler("");

	if (NumberShape.is(schema)) return new RegisterReconciler(0);

	if (BooleanShape.is(schema)) return new RegisterReconciler(false);

	if (EnumerationShape.is(schema)) return new RegisterReconciler(schema.literals.at(0));

	throw new SchemaUnsupportedError(schema.type);
}
