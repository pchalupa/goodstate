import type { Schema } from "@goodstate/schema";
import { ArraySchema } from "@goodstate/schema/array-schema";
import { BooleanSchema } from "@goodstate/schema/boolean-schema";
import { EnumerationSchema } from "@goodstate/schema/enumeration-schema";
import { NumberSchema } from "@goodstate/schema/number-schema";
import { ObjectSchema } from "@goodstate/schema/object-schema";
import { StringSchema } from "@goodstate/schema/string-schema";

import { SchemaUnsupportedError } from "../errors/schema-unsupported-error";
import { ListProjector } from "./list-projector";
import { MapProjector } from "./map-projector";
import { ProjectionCache } from "./projection-cache";
import type { Projector } from "./projector";
import { RegisterProjector } from "./register-projector";

/** Maps schema types to projectors that share one cache: object to `GMap`, array to `RGA`, everything else to `LWWRegister` */
export function createProjector(schema: ObjectSchema<Record<string, Schema>>, cache?: ProjectionCache): MapProjector;
export function createProjector(schema: ArraySchema<Schema>, cache?: ProjectionCache): ListProjector;
export function createProjector(
	schema: StringSchema | NumberSchema | BooleanSchema | EnumerationSchema<readonly [string, ...string[]]>,
	cache?: ProjectionCache,
): RegisterProjector;
export function createProjector(schema: Schema, cache?: ProjectionCache): Projector;
export function createProjector(schema: Schema, cache = new ProjectionCache()): Projector {
	if (ObjectSchema.is(schema)) {
		const fields = new Map<string, Projector>();

		for (const name in schema.properties) {
			fields.set(name, createProjector(schema.properties[name], cache));
		}

		return new MapProjector(fields, cache);
	}

	if (ArraySchema.is(schema)) return new ListProjector(createProjector(schema.items, cache), cache);

	if (StringSchema.is(schema) || NumberSchema.is(schema) || BooleanSchema.is(schema) || EnumerationSchema.is(schema)) {
		return new RegisterProjector(cache);
	}

	throw new SchemaUnsupportedError(schema.type);
}
