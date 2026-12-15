import { describe, expect, expectTypeOf, it } from "vitest";

import { ArrayShape } from "./array-shape";
import { BooleanShape } from "./boolean-shape";
import { EnumerationShape } from "./enumeration-shape";
import { array, boolean, enumeration, number, object, string } from "./index";
import { NumberShape } from "./number-shape";
import { ObjectShape } from "./object-shape";
import { type InferStateType, Shape } from "./shape";
import { StringShape } from "./string-shape";

describe("Shape", () => {
	it("creates a shape for each JSON Schema type", () => {
		expect(string()).toBeInstanceOf(StringShape);
		expect(number()).toBeInstanceOf(NumberShape);
		expect(boolean()).toBeInstanceOf(BooleanShape);
		expect(enumeration("todo")).toBeInstanceOf(EnumerationShape);
		expect(object({})).toBeInstanceOf(ObjectShape);
		expect(array(string())).toBeInstanceOf(ArrayShape);
	});

	it("names the type after the JSON Schema type", () => {
		expect(string().type).toBe("string");
		expect(number().type).toBe("number");
		expect(boolean().type).toBe("boolean");
		expect(enumeration("todo").type).toBe("enumeration");
		expect(object({}).type).toBe("object");
		expect(array(string()).type).toBe("array");
	});

	it("chains annotations", () => {
		const schema = string().entitle("email").describe("An email address");

		expect(schema).toBeInstanceOf(StringShape);
		expect(schema).toMatchInlineSnapshot(`
			StringShape {
			  "description": "An email address",
			  "title": "email",
			  "type": "string",
			}
		`);
	});

	it("omits annotations that were not set", () => {
		const schema = string();

		expect(schema.title).toBeUndefined();
		expect(schema.description).toBeUndefined();
	});

	it.each([
		{ name: "Shape", guard: Shape.is, schema: array(object({})), others: [{ type: "array" }] },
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

		for (const other of [...others, undefined, null]) {
			expect(guard(other)).toBe(false);
		}
	});

	it("infers the declared data type", () => {
		expectTypeOf<InferStateType<StringShape>>().toEqualTypeOf<string>();
		expectTypeOf<InferStateType<NumberShape>>().toEqualTypeOf<number>();
		expectTypeOf<InferStateType<BooleanShape>>().toEqualTypeOf<boolean>();
	});

	it("infers nested objects and arrays", () => {
		const schema = object({
			tickets: array(object({ title: string(), assignee: object({ name: string() }) })),
			language: string(),
		});

		expectTypeOf<InferStateType<typeof schema>>().toEqualTypeOf<{
			tickets: Array<{ title: string; assignee: { name: string } }>;
			language: string;
		}>();
	});
});
