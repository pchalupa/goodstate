import { EntityMismatchError } from "@goodstate/entities/errors/entity-mismatch-error";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { RGA } from "@goodstate/entities/kinds/rga";
import { array, enumeration, object, Schema, string } from "@goodstate/schema";
import { describe, expect, expectTypeOf, it } from "vitest";

import { SchemaUnsupportedError } from "../errors/schema-unsupported-error";
import { createProjector } from "./create-projector";
import type { ListProjector } from "./list-projector";
import type { MapProjector } from "./map-projector";
import type { RegisterProjector } from "./register-projector";
import { Trackers } from "./tracker/trackers";

describe("createProjector", () => {
	it("throws a type error for an unsupported schema", () => {
		const schema = string();

		Object.setPrototypeOf(schema, Object.prototype);
		Reflect.set(schema, "type", "date");

		expect(() => createProjector(schema)).toThrow(SchemaUnsupportedError);
		expect(() => createProjector(schema)).toThrow('Unsupported schema type "date".');
	});

	it("rejects an entity of the wrong kind", () => {
		const map = createProjector(object({ title: string() }));
		const list = createProjector(array(string()));
		const trackers = new Trackers();

		expect(() => map.read(new RGA([]))).toThrow(new EntityMismatchError("GMap"));
		expect(() => map.track(new RGA([]), trackers)).toThrow(new EntityMismatchError("GMap"));
		expect(() => map.defer(new RGA([]), trackers)).toThrow(new EntityMismatchError("GMap"));
		expect(() => list.read(new GMap({}))).toThrow(new EntityMismatchError("RGA"));
		expect(() => list.track(new GMap({}), trackers)).toThrow(new EntityMismatchError("RGA"));
		expect(() => list.defer(new GMap({}), trackers)).toThrow(new EntityMismatchError("RGA"));
	});

	it("types the projector by the schema kind", () => {
		expectTypeOf(createProjector(new Schema({ title: string() }))).toEqualTypeOf<MapProjector>();
		expectTypeOf(createProjector(object({ title: string() }))).toEqualTypeOf<MapProjector>();
		expectTypeOf(createProjector(array(string()))).toEqualTypeOf<ListProjector>();
		expectTypeOf(createProjector(string())).toEqualTypeOf<RegisterProjector>();
		expectTypeOf(createProjector(enumeration("todo", "done"))).toEqualTypeOf<RegisterProjector>();
	});

	it("types container projections and deferred trackers as objects", () => {
		expectTypeOf<ReturnType<MapProjector["read"]>>().toEqualTypeOf<object>();
		expectTypeOf<ReturnType<MapProjector["track"]>>().toEqualTypeOf<object>();
		expectTypeOf<ReturnType<MapProjector["defer"]>>().toEqualTypeOf<object>();
		expectTypeOf<ReturnType<ListProjector["read"]>>().toEqualTypeOf<object>();
		expectTypeOf<ReturnType<ListProjector["track"]>>().toEqualTypeOf<object>();
		expectTypeOf<ReturnType<ListProjector["defer"]>>().toEqualTypeOf<object>();
		expectTypeOf<ReturnType<Trackers["defer"]>>().toEqualTypeOf<object>();
	});
});
