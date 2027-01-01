import { describe, expect, it } from "vitest";

import { createBoard } from "../../../tests/board";
import { apply, read } from "../../../tests/patch";
import { OperationInvalidError } from "../../errors/operation-invalid-error";

const tickets = "/boards/0/tickets";
const labels = "/boards/0/tickets/0/labels";

describe("RemoveOperation", () => {
	it("removes an element, ignoring members it doesn't use", () => {
		const store = createBoard();

		expect(
			apply(store, [
				{ op: "remove", path: `${labels}/0`, value: "ignored", from: "/ignored" },
				{ op: "remove", path: `${tickets}/1` },
			]),
		).toStrictEqual([
			{ op: "remove", path: `${labels}/0` },
			{ op: "remove", path: `${tickets}/1` },
		]);
		expect(read(store, labels)).toStrictEqual(["ui"]);
		expect(read(store, tickets)).toHaveLength(1);
	});

	it.each([
		[
			{ op: "remove", path: "/boards/0/name" },
			"remove needs an element of an array. A property can't be removed: replace it with its default instead.",
		],
		[{ op: "remove", path: "/language" }, "remove needs an element of an array"],
		[{ op: "remove", path: "" }, "remove needs an element of an array"],
		[{ op: "remove", path: `${tickets}/-` }, '"-" is not an index'],
	])("rejects %j", (operation, reason) => {
		expect(() => apply(createBoard(), [operation])).toThrow(OperationInvalidError);
		expect(() => apply(createBoard(), [operation])).toThrow(reason);
	});
});
