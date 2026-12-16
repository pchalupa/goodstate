import { describe, expect, expectTypeOf, it } from "vitest";

import { JSONSchemaUnsupportedError } from "./errors/json-schema-unsupported-error";
import { ShapeUnsupportedError } from "./errors/shape-unsupported-error";
import { array, boolean, enumeration, number, object, Schema, string } from "./index";
import { JSONSchemaConverter } from "./json-schema/json-schema-converter";
import type { ObjectShape } from "./object-shape";
import { type Infer, Shape } from "./shape";
import type { StringShape } from "./string-shape";

const root = (properties: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
	$schema: JSONSchemaConverter.dialect,
	type: "object",
	properties,
	required: Object.keys(properties),
	...extra,
});

const rejection = (document: unknown): JSONSchemaUnsupportedError => {
	try {
		Schema.fromJSONSchema(document);
	} catch (error) {
		if (error instanceof JSONSchemaUnsupportedError) return error;

		throw error;
	}

	throw new Error("The document was accepted.");
};

const fixture = () => {
	const user = object({ name: string().describe("Display name."), admin: boolean() }).entitle("user");
	const comment = object({ author: user, body: string() }).entitle("Ticket comment").describe("A comment.");
	const ticket = object({
		assignee: user,
		status: enumeration("todo", "done"),
		estimate: number(),
		comments: array(comment),
	}).entitle("ticket");

	return new Schema({ owner: user, tickets: array(ticket).describe("Open tickets."), tags: array(string()) });
};

describe("Schema", () => {
	it("keeps its properties", () => {
		const name = string();
		const schema = new Schema({ name });

		expect(schema.properties.name).toBe(name);
	});

	it("infers the state type of its properties", () => {
		const schema = new Schema({ tickets: array(object({ title: string() })), language: enumeration("en", "cs") });

		expectTypeOf<Infer<typeof schema>>().toEqualTypeOf<{
			tickets: Array<{ title: string }>;
			language: "en" | "cs";
		}>();
	});

	it("can't be nested", () => {
		expectTypeOf<Schema>().not.toExtend<Shape>();

		// @ts-expect-error A root schema isn't a shape.
		object({ root: new Schema({}) });
		// @ts-expect-error A root schema isn't a shape.
		array(new Schema({}));
	});

	it("isn't an object schema", () => {
		expectTypeOf<ObjectShape<{ name: StringShape }>>().not.toExtend<Schema>();
	});

	it("has no type-only state property", () => {
		expectTypeOf<Schema>().not.toHaveProperty("inferredType");
		expectTypeOf<Shape>().not.toHaveProperty("inferredType");
	});

	it("guards the Schema type", () => {
		expect(Schema.is(new Schema({}))).toBe(true);

		for (const other of [object({}), { properties: {} }, undefined, null]) {
			expect(Schema.is(other)).toBe(false);
		}
	});
});

describe("toJSONSchema", () => {
	it("exports every shape type", () => {
		const schema = new Schema({
			title: string(),
			count: number(),
			done: boolean(),
			status: enumeration("a", "b"),
			settings: object({ x: string() }),
			tags: array(string()),
		});

		expect(schema.toJSONSchema()).toStrictEqual({
			$schema: JSONSchemaConverter.dialect,
			type: "object",
			properties: {
				title: { type: "string" },
				count: { type: "number" },
				done: { type: "boolean" },
				status: { type: "string", enum: ["a", "b"] },
				settings: { type: "object", properties: { x: { type: "string" } }, required: ["x"] },
				tags: { type: "array", items: { type: "string" } },
			},
			required: ["title", "count", "done", "status", "settings", "tags"],
		});
	});

	it("exports descriptions inline", () => {
		const schema = new Schema({ name: string().describe("d") });

		expect(schema.toJSONSchema().properties.name).toStrictEqual({ type: "string", description: "d" });
	});

	it("exports titles inline", () => {
		const user = object({ name: string() }).entitle("user").describe("A user.");

		expect(new Schema({ owner: user }).toJSONSchema().properties.owner).toStrictEqual({
			type: "object",
			title: "user",
			description: "A user.",
			properties: { name: { type: "string" } },
			required: ["name"],
		});
	});

	it("writes reused shapes inline", () => {
		const point = object({ x: number() }).entitle("point");
		const document = new Schema({ start: point, end: point }).toJSONSchema();

		expect(document.properties.start).toStrictEqual(document.properties.end);
		expect(document.properties.start).toStrictEqual({
			type: "object",
			title: "point",
			properties: { x: { type: "number" } },
			required: ["x"],
		});
	});

	it("exports different shapes that share a title", () => {
		const document = new Schema({ a: string().entitle("x"), b: number().entitle("x") }).toJSONSchema();

		expect(document.properties).toStrictEqual({
			a: { type: "string", title: "x" },
			b: { type: "number", title: "x" },
		});
	});

	it("throws when a shape isn't a built-in shape", () => {
		class CustomShape extends Shape {
			public readonly type = "string";
		}

		expect(() => new Schema({ value: new CustomShape() }).toJSONSchema()).toThrow(ShapeUnsupportedError);
	});

	it("exports an empty root", () => {
		expect(new Schema({}).toJSONSchema()).toStrictEqual({
			$schema: JSONSchemaConverter.dialect,
			type: "object",
			properties: {},
			required: [],
		});
	});
});

describe("fromJSONSchema", () => {
	it("round-trips a schema", () => {
		const document = fixture().toJSONSchema();

		expect(Schema.fromJSONSchema(JSON.parse(JSON.stringify(document))).toJSONSchema()).toStrictEqual(document);
	});

	it("accepts any key order", () => {
		const shuffled = {
			required: ["b", "a"],
			properties: {
				b: { required: ["d", "c"], properties: { d: { type: "number" }, c: { type: "number" } }, type: "object" },
				a: { type: "string" },
			},
			type: "object",
			$schema: JSONSchemaConverter.dialect,
		};

		expect(Schema.fromJSONSchema(shuffled).toJSONSchema()).toStrictEqual({
			$schema: JSONSchemaConverter.dialect,
			type: "object",
			properties: {
				b: { type: "object", properties: { d: { type: "number" }, c: { type: "number" } }, required: ["d", "c"] },
				a: { type: "string" },
			},
			required: ["b", "a"],
		});
	});

	it("imports a title on an inline node", () => {
		const imported = Schema.fromJSONSchema(root({ a: { type: "string", title: "x" } }));

		expect(imported.properties.a?.title).toBe("x");
	});

	it("accepts a document without $schema", () => {
		const { $schema: _, ...document } = new Schema({ a: string() }).toJSONSchema();

		expect(Schema.fromJSONSchema(document).properties.a?.type).toBe("string");
	});

	it("keeps __proto__ as a property", () => {
		const document = new Schema({ ["__proto__"]: string().entitle("__proto__") }).toJSONSchema();
		const imported = Schema.fromJSONSchema(JSON.parse(JSON.stringify(document)));

		expect(Object.getPrototypeOf(imported.properties)).toBe(Object.prototype);
		expect(Object.keys(imported.properties)).toStrictEqual(["__proto__"]);
		expect(imported.toJSONSchema()).toStrictEqual(JSON.parse(JSON.stringify(document)));
	});

	it("imports an empty root", () => {
		expect(Schema.fromJSONSchema(new Schema({}).toJSONSchema()).properties).toStrictEqual({});
	});

	it.each([
		{ name: "null", document: null, pointer: "" },
		{ name: "an array", document: [], pointer: "" },
		{ name: "a string", document: "x", pointer: "" },
		{ name: "a number", document: 1, pointer: "" },
		{ name: "a root title", document: root({}, { title: "x" }), pointer: "" },
		{ name: "a root description", document: root({}, { description: "x" }), pointer: "" },
		{ name: "a root $id", document: root({}, { $id: "https://example.com/schema" }), pointer: "" },
		{
			name: "another dialect",
			document: root({}, { $schema: "http://json-schema.org/draft-07/schema#" }),
			pointer: "/$schema",
		},
		{ name: "properties that aren't an object", document: root({}, { properties: [] }), pointer: "/properties" },
		{ name: "an unknown type", document: root({ a: { type: "integer" } }), pointer: "/properties/a" },
		{ name: "a missing type", document: root({ a: {} }), pointer: "/properties/a" },
		{ name: "an empty enum", document: root({ a: { type: "string", enum: [] } }), pointer: "/properties/a" },
		{ name: "a non-string enum", document: root({ a: { type: "string", enum: [1] } }), pointer: "/properties/a" },
		{
			name: "a sparse enum",
			document: root({ a: { type: "string", enum: Object.assign(["a", "b"], { length: 3 }) } }),
			pointer: "/properties/a",
		},
		{
			name: "a non-string title",
			document: root({ a: { type: "string", title: 1 } }),
			pointer: "/properties/a",
		},
		{
			name: "a non-string description",
			document: root({ a: { type: "string", description: 1 } }),
			pointer: "/properties/a",
		},
		{
			name: "a required key missing",
			document: root({ a: { type: "string" } }, { required: [] }),
			pointer: "/required",
		},
		{ name: "an extra required key", document: root({}, { required: ["a"] }), pointer: "/required" },
		{
			name: "a duplicate required key",
			document: root({ a: { type: "string" } }, { required: ["a", "a"] }),
			pointer: "/required",
		},
		{
			name: "a nested required key missing",
			document: root({ a: { type: "object", properties: { b: { type: "string" } }, required: [] } }),
			pointer: "/properties/a/required",
		},
		{
			name: "an escaped key in the pointer",
			document: root({ "a/b": { type: "integer" } }),
			pointer: "/properties/a~1b",
		},
		{ name: "a $ref", document: root({ a: { $ref: "#/$defs/u" } }), pointer: "/properties/a" },
		{ name: "root $defs", document: root({}, { $defs: {} }), pointer: "" },
	])("rejects $name", ({ document, pointer }) => {
		expect(rejection(document).pointer).toBe(pointer);
	});

	it("names the unsupported keyword", () => {
		const error = rejection(root({ tickets: { type: "array", items: { type: "string", minLength: 1 } } }));

		expect(error.pointer).toBe("/properties/tickets/items");
		expect(error.message).toBe('Unsupported keyword "minLength" at /properties/tickets/items');
	});

	it("describes the root in messages", () => {
		expect(rejection(null).message).toMatch(/at the root$/);
	});
});
