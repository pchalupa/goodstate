import { describe, expect, expectTypeOf, it } from "vitest";

import { JSONSchemaUnsupportedError } from "./errors/json-schema-unsupported-error";
import { ShapeUnsupportedError } from "./errors/shape-unsupported-error";
import { array, boolean, enumeration, number, object, Schema, string, type UndeclaredLiteral } from "./index";
import { JSON_SCHEMA_DIALECT } from "./json-schema/json-schema-document";
import type { ObjectShape } from "./object-shape";
import { type Infer, Shape } from "./shape";
import type { StringShape } from "./string-shape";

const root = (properties: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
	$schema: JSON_SCHEMA_DIALECT,
	type: "object",
	properties,
	required: Object.keys(properties),
	...extra,
});

const rejection = (document: unknown): JSONSchemaUnsupportedError => {
	try {
		Schema.fromJSONSchema(document);
	} catch (error) {
		if (JSONSchemaUnsupportedError.is(error)) return error;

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
	it("infers the state type of its properties", () => {
		const schema = new Schema({ tickets: array(object({ title: string() })), language: enumeration("en", "cs") });

		expectTypeOf<Infer<typeof schema>>().toEqualTypeOf<{
			tickets: Array<{ title: string }>;
			language: "en" | "cs" | UndeclaredLiteral;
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

	it("guards the Schema type", () => {
		expect(Schema.is(new Schema({}))).toBe(true);

		for (const other of [object({}), { properties: {} }]) {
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
			$schema: "https://json-schema.org/draft/2020-12/schema",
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

		const node = { type: "object", title: "point", properties: { x: { type: "number" } }, required: ["x"] };

		expect(document.properties).toStrictEqual({ start: node, end: node });
	});

	it("throws when a shape isn't a built-in shape", () => {
		class CustomShape extends Shape<string> {
			public readonly type = "string";

			public createDefault(): string {
				return "";
			}

			public read(): string {
				return "";
			}
		}

		const exportCustomShape = () => new Schema({ value: new CustomShape() }).toJSONSchema();

		expect(exportCustomShape).toThrow(ShapeUnsupportedError);
		expect(exportCustomShape).toThrow(
			expect.objectContaining({ type: "string", message: 'Unsupported shape type "string".' }),
		);
	});
});

describe("fromJSONSchema", () => {
	it.each([
		{ name: "a schema", schema: fixture() },
		{ name: "an empty root", schema: new Schema({}) },
	])("round-trips $name", ({ schema }) => {
		const document = schema.toJSONSchema();

		expect(Schema.fromJSONSchema(JSON.parse(JSON.stringify(document))).toJSONSchema()).toStrictEqual(document);
	});

	it("accepts keywords and required keys in any order", () => {
		const shuffled = {
			required: ["a", "b"],
			properties: {
				b: { required: ["c", "d"], properties: { d: { type: "number" }, c: { type: "number" } }, type: "object" },
				a: { type: "string" },
			},
			type: "object",
			$schema: JSON_SCHEMA_DIALECT,
		};

		expect(Schema.fromJSONSchema(shuffled).toJSONSchema()).toStrictEqual({
			$schema: JSON_SCHEMA_DIALECT,
			type: "object",
			properties: {
				b: { type: "object", properties: { d: { type: "number" }, c: { type: "number" } }, required: ["d", "c"] },
				a: { type: "string" },
			},
			required: ["b", "a"],
		});
	});

	it("keeps __proto__ as a property", () => {
		const document = new Schema({ ["__proto__"]: string().entitle("__proto__") }).toJSONSchema();
		const imported = Schema.fromJSONSchema(JSON.parse(JSON.stringify(document)));

		expect(Object.getPrototypeOf(imported.properties)).toBe(Object.prototype);
		expect(Object.keys(imported.properties)).toStrictEqual(["__proto__"]);
		expect(imported.toJSONSchema()).toStrictEqual(JSON.parse(JSON.stringify(document)));
	});

	it.each([
		{ name: "null", document: null, message: `Expected a "${JSON_SCHEMA_DIALECT}" document of type "object"` },
		{ name: "a root title", document: root({}, { title: "x" }), message: 'Unsupported keyword "title"' },
		{
			name: "another dialect",
			document: root({}, { $schema: "http://json-schema.org/draft-07/schema#" }),
			message: `Expected a "${JSON_SCHEMA_DIALECT}" document of type "object"`,
		},
		{
			name: "a root of another type",
			document: root({}, { type: "array" }),
			message: `Expected a "${JSON_SCHEMA_DIALECT}" document of type "object"`,
		},
		{
			name: "properties that aren't an object",
			document: root({}, { properties: [] }),
			message: 'Expected "properties" to be an object',
		},
		{ name: "an unknown type", document: root({ a: { type: "integer" } }), message: 'Unsupported type "integer"' },
		{ name: "a node that isn't an object", document: root({ a: "string" }), message: "Expected a schema object" },
		{
			name: "an enum that isn't an array",
			document: root({ a: { type: "string", enum: "todo" } }),
			message: 'Expected "enum" to list strings',
		},
		{
			name: "an empty enum",
			document: root({ a: { type: "string", enum: [] } }),
			message: 'Expected "enum" to list strings',
		},
		{
			name: "a sparse enum",
			document: root({ a: { type: "string", enum: Object.assign(["a", "b"], { length: 3 }) } }),
			message: 'Expected "enum" to list strings',
		},
		{
			name: "a non-string title",
			document: root({ a: { type: "string", title: 1 } }),
			message: 'Expected "title" to be a string',
		},
		{
			name: "a non-string description",
			document: root({ a: { type: "string", description: 1 } }),
			message: 'Expected "description" to be a string',
		},
		{
			name: "a missing required",
			document: { $schema: JSON_SCHEMA_DIALECT, type: "object", properties: {} },
			message: 'Expected "required" to list every property once',
		},
		{
			name: "an extra required key",
			document: root({}, { required: ["a"] }),
			message: 'Expected "required" to list every property once',
		},
		{
			name: "a duplicate required key",
			document: root({ a: { type: "string" }, b: { type: "string" } }, { required: ["a", "a"] }),
			message: 'Expected "required" to list every property once',
		},
		{
			name: "a nested required key missing",
			document: root({ a: { type: "object", properties: { b: { type: "string" } }, required: [] } }),
			message: 'Expected "required" to list every property once',
		},
	])("rejects $name", ({ document, message }) => {
		expect(rejection(document).message).toBe(message);
	});

	it.each([
		{ kind: "a string", node: { type: "string", minLength: 1 }, keyword: "minLength" },
		{ kind: "an enumeration", node: { type: "string", enum: ["a"], default: "a" }, keyword: "default" },
		{ kind: "a number", node: { type: "number", minimum: 0 }, keyword: "minimum" },
		{ kind: "a boolean", node: { type: "boolean", default: false }, keyword: "default" },
		{
			kind: "an object",
			node: { type: "object", properties: {}, required: [], additionalProperties: false },
			keyword: "additionalProperties",
		},
		{ kind: "an array", node: { type: "array", items: { type: "string" }, minItems: 1 }, keyword: "minItems" },
	])("rejects an unknown keyword on $kind", ({ node, keyword }) => {
		expect(rejection(root({ a: node })).message).toBe(`Unsupported keyword "${keyword}"`);
	});
});
