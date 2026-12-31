import { assertArray } from "@goodstate/guards/assert-array";
import { assertObject } from "@goodstate/guards/assert-object";
import { describe, expect, expectTypeOf, it } from "vitest";

import { ArrayShape } from "./array-shape";
import { BooleanShape } from "./boolean-shape";
import { EnumerationShape } from "./enumeration-shape";
import { array, boolean, enumeration, number, object, Schema, string } from "./index";
import { NumberShape } from "./number-shape";
import { ObjectShape } from "./object-shape";
import { ScalarShape } from "./scalar-shape";
import { type Infer, type Reader, Shape, type Shapes } from "./shape";
import { StringShape } from "./string-shape";

describe("Shape", () => {
	it("chains annotations", () => {
		const schema = string().entitle("email").describe("An email address");

		expect(schema).toMatchInlineSnapshot(`
			StringShape {
			  "description": "An email address",
			  "title": "email",
			  "type": "string",
			}
		`);
	});

	it.each([
		{ name: "Shape", guard: Shape.is, schema: array(object({})), others: [{ type: "array" }] },
		{ name: "ScalarShape", guard: ScalarShape.is, schema: string(), others: [object({}), { type: "string" }] },
		{ name: "StringShape", guard: StringShape.is, schema: string(), others: [number(), { type: "string" }] },
		{ name: "NumberShape", guard: NumberShape.is, schema: number(), others: [string(), { type: "number" }] },
		{ name: "BooleanShape", guard: BooleanShape.is, schema: boolean(), others: [string(), { type: "boolean" }] },
		{
			name: "EnumerationShape",
			guard: EnumerationShape.is,
			schema: enumeration("todo"),
			others: [string(), { type: "enumeration", literals: ["todo"] }],
		},
		{
			name: "ObjectShape",
			guard: ObjectShape.is,
			schema: object({}),
			others: [array(string()), { properties: {}, type: "object" }],
		},
		{
			name: "ArrayShape",
			guard: ArrayShape.is,
			schema: array(string()),
			others: [object({}), { items: string(), type: "array" }],
		},
	])("guards the $name type", ({ guard, schema, others }) => {
		expect(guard(schema)).toBe(true);

		for (const other of others) {
			expect(guard(other)).toBe(false);
		}
	});

	it("infers the declared data type", () => {
		expectTypeOf<Infer<StringShape>>().toEqualTypeOf<string>();
		expectTypeOf<Infer<NumberShape>>().toEqualTypeOf<number>();
		expectTypeOf<Infer<BooleanShape>>().toEqualTypeOf<boolean>();
	});

	it("infers nested objects and arrays", () => {
		const schema = object({
			tickets: array(object({ title: string(), assignee: object({ name: string() }) })),
			language: string(),
		});

		expectTypeOf<Infer<typeof schema>>().toEqualTypeOf<{
			tickets: Array<{ title: string; assignee: { name: string } }>;
			language: string;
		}>();
	});

	it("infers only from schemas and shapes", () => {
		// @ts-expect-error A look-alike plain object describes no value.
		expectTypeOf<Infer<{ type: "string" }>>().toBeNever();
	});

	it("lets a generic function build a shape from the properties it gets", () => {
		const row = <Properties extends Record<string, Shape>>(
			properties: Properties & Shapes<Properties>,
		): ObjectShape<Properties> => object(properties);
		const ticket = row({ title: string(), votes: number() });

		expectTypeOf<Infer<typeof ticket>>().toEqualTypeOf<{ title: string; votes: number }>();
		// @ts-expect-error A plain value isn't a shape.
		row({ title: "" });
	});
});

describe("defaults", () => {
	it("creates a separate default on every call", () => {
		const shape = object({
			title: string(),
			votes: number(),
			done: boolean(),
			status: enumeration("todo", "done"),
			tags: array(string()),
			author: object({ name: string() }),
		});
		const changed = shape.createDefault();

		changed.tags.push("red");
		changed.author.name = "Ann";

		expect(shape.createDefault()).toStrictEqual({
			title: "",
			votes: 0,
			done: false,
			status: "todo",
			tags: [],
			author: { name: "" },
		});
	});

	it("keeps __proto__ as a property", () => {
		const value = object({ ["__proto__"]: string() }).createDefault();

		expect(Object.keys(value)).toStrictEqual(["__proto__"]);
		expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
	});
});

describe("scalar values", () => {
	it.each([
		{ name: "a string", shape: string(), fitting: ["", "a"], other: [1, null, undefined], fallback: "" },
		{ name: "a number", shape: number(), fitting: [0, -1.5], other: ["5", Number.NaN, Infinity, null], fallback: 0 },
		{ name: "a boolean", shape: boolean(), fitting: [true, false], other: [0, "true", undefined], fallback: false },
		{
			name: "an enumeration",
			shape: enumeration("todo", "done"),
			fitting: ["done", "review"],
			other: [1, null, undefined],
			fallback: "todo",
		},
	])("fits only the values of $name and falls back to its default", ({ shape, fitting, other, fallback }) => {
		for (const value of fitting) {
			expect(shape.matches(value)).toBe(true);
			expect(shape.fit(value)).toBe(value);
		}

		for (const value of other) {
			expect(shape.matches(value)).toBe(false);
			expect(shape.fit(value)).toBe(fallback);
		}
	});
});

describe("Reader", () => {
	const json: Reader<unknown> = {
		scalar: (source) => source,
		list(source, items) {
			assertArray(source);

			return source.map((item) => items.read(item, json));
		},
		map(source, properties, defaults) {
			assertObject(source);

			const state = { ...defaults };

			for (const name in properties) state[name] = properties[name].read(source[name], json);

			return state;
		},
	};

	it("reads a whole schema from another kind of data", () => {
		const schema = new Schema({
			language: enumeration("en", "cs"),
			tickets: array(object({ title: string(), votes: number(), author: object({ name: string() }) })),
		});
		const source = {
			language: "de",
			tickets: [
				{ title: "Bug", votes: "5", author: { name: "Ann" } },
				{ votes: 2, author: {}, extra: true },
			],
		};

		const state = schema.read(source, json);

		expectTypeOf(state).toEqualTypeOf<Infer<typeof schema>>();
		expect(state).toStrictEqual({
			language: "de",
			tickets: [
				{ title: "Bug", votes: 0, author: { name: "Ann" } },
				{ title: "", votes: 2, author: { name: "" } },
			],
		});
	});
});
