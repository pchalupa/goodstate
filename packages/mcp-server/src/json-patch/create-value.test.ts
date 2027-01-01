import { boolean, enumeration, number, string } from "@goodstate/schema";
import { describe, expect, it } from "vitest";

import { labelsShape, passkeysShape, ticketsShape } from "../../tests/board";
import { ValueInvalidError } from "../errors/value-invalid-error";
import { createValue } from "./create-value";

const uuid = expect.stringMatching(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);

describe("createValue", () => {
	it("accepts a scalar of the shape, and an array of them", () => {
		expect(() => createValue(string(), "x")).not.toThrow();
		expect(() => createValue(boolean(), true)).not.toThrow();
		expect(() => createValue(labelsShape, ["a", "b"])).not.toThrow();
	});

	it.each([
		[string(), 42, "value must be a string, not 42."],
		[string(), null, "value must be a string, not null."],
		[number(), "3", 'value must be a number, not "3".'],
		[number(), Number.NaN, "value must be a number"],
		[enumeration("todo", "done"), "closed", 'value must be one of "todo", "done", not "closed".'],
		[boolean(), "yes", 'value must be a boolean, not "yes".'],
		[labelsShape, "bug", 'value must be an array, not "bug".'],
		[labelsShape, ["a", 1], "value[1] must be a string, not 1."],
	])("rejects %j for %j", (shape, value, message) => {
		expect(() => createValue(shape, value)).toThrow(ValueInvalidError);
		expect(() => createValue(shape, value)).toThrow(message);
	});

	it("quotes a long value cut to 80 characters", () => {
		expect(() => createValue(number(), "x".repeat(200))).toThrow(`value must be a number, not "${"x".repeat(79)}….`);
	});

	it("fills a missing or empty id of a row with a UUID at every level, and leaves the input as it was", () => {
		const input = [{ title: "New", comments: [{ body: "Hi" }, { id: "", body: "Yo" }, { id: "c9", body: "Ok" }] }];

		expect(createValue(ticketsShape, input)).toMatchObject([
			{
				id: uuid,
				title: "New",
				comments: [
					{ id: uuid, body: "Hi" },
					{ id: uuid, body: "Yo" },
					{ id: "c9", body: "Ok" },
				],
			},
		]);
		expect(input).toStrictEqual([
			{ title: "New", comments: [{ body: "Hi" }, { id: "", body: "Yo" }, { id: "c9", body: "Ok" }] },
		]);
	});

	it("fills what the value leaves out with schema defaults, at every level", () => {
		const input = { id: "t9", owner: { name: "Cy" }, comments: [{ id: "c1" }] };

		expect(createValue(ticketsShape.items, input)).toStrictEqual({
			id: "t9",
			title: "",
			status: "todo",
			estimate: 0,
			labels: [],
			comments: [{ id: "c1", body: "" }],
			owner: { name: "Cy", passkeys: [] },
		});
	});

	it("adds no id to a row of an array whose rows have none, and takes scalar items", () => {
		expect(createValue(passkeysShape, [{ credentialId: "k9" }])).toStrictEqual([{ credentialId: "k9", algorithm: 0 }]);
		expect(createValue(labelsShape, ["bug"])).toStrictEqual(["bug"]);
	});

	it.each([
		[{ title: 1 }, "value.title must be a string, not 1."],
		[{ labels: [1] }, "value.labels[0] must be a string, not 1."],
		[{ labels: "bug" }, 'value.labels must be an array, not "bug".'],
		[{ nope: 1 }, 'value has an unknown property "nope".'],
		["text", 'value must be an object, not "text".'],
	])("rejects %j for a ticket", (value, message) => {
		expect(() => createValue(ticketsShape.items, value)).toThrow(ValueInvalidError);
		expect(() => createValue(ticketsShape.items, value)).toThrow(message);
	});
});
