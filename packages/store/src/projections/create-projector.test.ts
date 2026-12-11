import { EntityMismatchError } from "@goodstate/entities/errors/entity-mismatch-error";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { RGA } from "@goodstate/entities/kinds/rga";
import { array, boolean, enumeration, number, object, string } from "@goodstate/schema";
import { describe, expect, expectTypeOf, it } from "vitest";

import { SchemaUnsupportedError } from "../errors/schema-unsupported-error";
import { StoreError } from "../errors/store-error";
import { createProjector } from "./create-projector";
import { ListProjector } from "./list-projector";
import { MapProjector } from "./map-projector";
import { RegisterProjector } from "./register-projector";
import { Trackers } from "./tracker/trackers";
import { View } from "./view";

describe("createProjector", () => {
	it("creates a map projector for an object schema", () => {
		expect(createProjector(object({ title: string() }))).toBeInstanceOf(MapProjector);
	});

	it("creates a list projector for an array schema", () => {
		expect(createProjector(array(string()))).toBeInstanceOf(ListProjector);
	});

	it.each([
		["string", string()],
		["number", number()],
		["boolean", boolean()],
		["enumeration", enumeration("todo", "done")],
	])("creates a register projector for a %s schema", (_name, schema) => {
		expect(createProjector(schema)).toBeInstanceOf(RegisterProjector);
	});

	it("throws a type error for an unsupported schema", () => {
		const schema = string();

		Object.setPrototypeOf(schema, Object.prototype);
		Reflect.set(schema, "type", "date");

		expect(() => createProjector(schema)).toThrow(SchemaUnsupportedError);
		expect(() => createProjector(schema)).toThrow(StoreError);
		expect(() => createProjector(schema)).toThrow('Unsupported schema type "date".');
	});

	it("rejects an entity of the wrong kind", () => {
		const map = createProjector(object({ title: string() }));
		const list = createProjector(array(string()));
		const trackers = new Trackers();

		expect(() => map.read(new RGA([]), new View())).toThrow(new EntityMismatchError("GMap"));
		expect(() => map.track(new RGA([]), trackers)).toThrow(new EntityMismatchError("GMap"));
		expect(() => map.defer(new RGA([]), trackers)).toThrow(new EntityMismatchError("GMap"));
		expect(() => list.read(new GMap({}), new View())).toThrow(new EntityMismatchError("RGA"));
		expect(() => list.track(new GMap({}), trackers)).toThrow(new EntityMismatchError("RGA"));
		expect(() => list.defer(new GMap({}), trackers)).toThrow(new EntityMismatchError("RGA"));
	});

	it("types the projector by the schema kind", () => {
		expectTypeOf(createProjector(object({ title: string() }))).toEqualTypeOf<MapProjector>();
		expectTypeOf(createProjector(array(string()))).toEqualTypeOf<ListProjector>();
		expectTypeOf(createProjector(string())).toEqualTypeOf<RegisterProjector>();
		expectTypeOf(createProjector(enumeration("todo", "done"))).toEqualTypeOf<RegisterProjector>();
	});
});
