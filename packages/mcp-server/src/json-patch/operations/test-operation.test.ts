import { number, Schema } from "@goodstate/schema";
import { JSONPointer } from "json-p3";
import { describe, expect, it } from "vitest";

import { createBoard } from "../../../tests/board";
import { apply } from "../../../tests/patch";
import { OperationInvalidError } from "../../errors/operation-invalid-error";
import { TestOperation } from "./test-operation";

const labels = "/boards/0/tickets/0/labels";
const comment = "/boards/0/tickets/0/comments/0";

describe("TestOperation", () => {
	it("passes when the value equals the given one, whatever the order of its members", () => {
		const store = createBoard();

		expect(
			apply(store, [
				{ op: "test", path: "/boards/0/id", value: "b1" },
				{ op: "test", path: labels, value: ["bug", "ui"] },
				{ op: "test", path: comment, value: { body: "Hello", id: "c1" } },
			]),
		).toStrictEqual([
			{ op: "test", path: "/boards/0/id" },
			{ op: "test", path: labels },
			{ op: "test", path: comment },
		]);
	});

	it("compares the value as the JSON an agent reads, where NaN is null", () => {
		const schema = new Schema({ estimate: number() });
		const operation = new TestOperation(JSONPointer.fromString("/estimate"), null);

		expect(operation.apply(schema, { estimate: Number.NaN })).toStrictEqual({ path: "/estimate" });
	});

	it.each([
		[{ op: "test", path: "/boards/0/id", value: "b2" }, 'patch[0] (test /boards/0/id): the value is "b1", not "b2".'],
		[{ op: "test", path: labels, value: ["ui", "bug"] }, "the value differs from the one given."],
		[{ op: "test", path: labels, value: ["bug", "ui", "x"] }, "the value differs from the one given."],
		[{ op: "test", path: comment, value: { id: "c1", body: "Bye" } }, "the value differs from the one given."],
		[{ op: "test", path: comment, value: { id: "c1", body: "Hello", at: 1 } }, "the value differs from the one given."],
		[{ op: "test", path: "/boards/5/id", value: "b1" }, '"5" is not an index'],
		[{ op: "test", path: `${labels}/-`, value: "x" }, '"-" is not an index'],
	])("rejects %j", (operation, reason) => {
		expect(() => apply(createBoard(), [operation])).toThrow(OperationInvalidError);
		expect(() => apply(createBoard(), [operation])).toThrow(reason);
	});
});
