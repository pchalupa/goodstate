import { Schema, type Shape } from "@goodstate/schema";
import { ArrayShape } from "@goodstate/schema/array-shape";
import { BooleanShape } from "@goodstate/schema/boolean-shape";
import { EnumerationShape } from "@goodstate/schema/enumeration-shape";
import { NumberShape } from "@goodstate/schema/number-shape";
import { ObjectShape } from "@goodstate/schema/object-shape";
import { StringShape } from "@goodstate/schema/string-shape";

import { SchemaUnsupportedError } from "../errors/schema-unsupported-error";
import { ListProjector } from "./list-projector";
import { MapProjector } from "./map-projector";
import { ProjectionCache } from "./projection-cache";
import type { Projector } from "./projector";
import { RegisterProjector } from "./register-projector";

/** Builds the projector tree of a store's schema, whose projectors all share `cache`. */
export function createProjector(schema: Schema, cache?: ProjectionCache): MapProjector;
/** Builds a projector that reads an object shape from a `GMap`, sharing `cache` with its field projectors. */
export function createProjector(schema: ObjectShape<Record<string, Shape>>, cache?: ProjectionCache): MapProjector;
/** Builds a projector that reads an array shape from an `RGA`, sharing `cache` with its item projector. */
export function createProjector(schema: ArrayShape<Shape>, cache?: ProjectionCache): ListProjector;
/** Builds a projector that reads a scalar shape from an `LWWRegister`. */
export function createProjector(
	schema: StringShape | NumberShape | BooleanShape | EnumerationShape<readonly [string, ...string[]]>,
	cache?: ProjectionCache,
): RegisterProjector;
/** Builds the projector of a built-in shape, throwing {@link SchemaUnsupportedError} for any other shape. */
export function createProjector(schema: Shape, cache?: ProjectionCache): Projector;
export function createProjector(schema: Schema | Shape, cache = new ProjectionCache()): Projector {
	if (Schema.is(schema) || ObjectShape.is(schema)) {
		const fields = new Map<string, Projector>();

		for (const name in schema.properties) {
			fields.set(name, createProjector(schema.properties[name], cache));
		}

		return new MapProjector(fields, cache);
	}

	if (ArrayShape.is(schema)) return new ListProjector(createProjector(schema.items, cache), cache);

	if (StringShape.is(schema) || NumberShape.is(schema) || BooleanShape.is(schema) || EnumerationShape.is(schema)) {
		return new RegisterProjector(cache);
	}

	throw new SchemaUnsupportedError(schema.type);
}
