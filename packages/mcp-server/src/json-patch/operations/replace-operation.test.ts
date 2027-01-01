import { describe, expect, it } from "vitest";

import { createBoard, exchange, replicate } from "../../../tests/board";
import { apply, read } from "../../../tests/patch";
import { OperationInvalidError } from "../../errors/operation-invalid-error";

const tickets = "/boards/0/tickets";
const labels = "/boards/0/tickets/0/labels";

describe("ReplaceOperation", () => {
	it("writes a scalar and returns its path", () => {
		const store = createBoard();

		expect(apply(store, [{ op: "replace", path: `${tickets}/0/title`, value: "Renamed" }])).toStrictEqual([
			{ op: "replace", path: `${tickets}/0/title` },
		]);
		expect(read(store, `${tickets}/0/title`)).toBe("Renamed");
	});

	it("writes a root, a nested property and a scalar element", () => {
		const store = createBoard();

		apply(store, [
			{ op: "replace", path: "/language", value: "cs" },
			{ op: "replace", path: `${tickets}/0/owner/name`, value: "Cy" },
			{ op: "replace", path: `${labels}/0`, value: "feature" },
		]);

		expect(read(store, "/language")).toBe("cs");
		expect(read(store, `${tickets}/0/owner/name`)).toBe("Cy");
		expect(read(store, labels)).toStrictEqual(["feature", "ui"]);
	});

	it("replaces an array of scalars as a whole", () => {
		const store = createBoard();

		apply(store, [{ op: "replace", path: labels, value: ["a"] }]);

		expect(read(store, labels)).toStrictEqual(["a"]);
	});

	it("keeps the row, so another replica's edit to it survives a merge", () => {
		const first = createBoard();
		const second = replicate(first);

		apply(first, [{ op: "replace", path: `${tickets}/0/title`, value: "Agent" }]);
		apply(second, [{ op: "replace", path: `${tickets}/0/estimate`, value: 8 }]);
		exchange(first, second);

		expect(read(first, `${tickets}/0`)).toMatchObject({ title: "Agent", estimate: 8 });
		expect(read(second, tickets)).toStrictEqual(read(first, tickets));
	});

	it("lets a row keep its id, and any other property be empty or hold an id that is taken", () => {
		const store = createBoard();

		apply(store, [
			{ op: "replace", path: "/boards/1/id", value: "b2" },
			{ op: "replace", path: "/boards/1/name", value: "b1" },
			{ op: "replace", path: `${tickets}/0/title`, value: "" },
		]);

		expect(read(store, "/boards/1")).toMatchObject({ id: "b2", name: "b1" });
		expect(read(store, `${tickets}/0/title`)).toBe("");
	});

	it.each([
		[
			{ op: "replace", path: `${tickets}/0/status`, value: "closed" },
			'value must be one of "todo", "done", not "closed".',
		],
		[
			{ op: "replace", path: `${tickets}/0`, value: { title: "x" } },
			"/boards/0/tickets/0 is an object, and only a scalar or an array of scalars can be written whole. Edit its properties or its elements one at a time.",
		],
		[
			{ op: "replace", path: tickets, value: [] },
			"/boards/0/tickets is an array, and only a scalar or an array of scalars can be written whole. Edit its properties or its elements one at a time.",
		],
		[{ op: "replace", path: "", value: {} }, "The state is an object"],
		[{ op: "replace", path: "/boards/1/id", value: "b1" }, 'value is "b1", the id of another element in /boards.'],
		[{ op: "replace", path: "/boards/1/id", value: "" }, 'value is "", and an id can\'t be empty.'],
		[{ op: "replace", path: `${labels}/-`, value: "x" }, '"-" is not an index'],
		[{ op: "replace", path: `${labels}/2`, value: "x" }, '"2" is not an index'],
		[{ op: "replace", path: "/constructor", value: 1 }, 'unknown property "constructor"'],
		[{ op: "replace", path: "/boards/length", value: 1 }, '"length" is not an index'],
	])("rejects %j", (operation, reason) => {
		expect(() => apply(createBoard(), [operation])).toThrow(OperationInvalidError);
		expect(() => apply(createBoard(), [operation])).toThrow(reason);
	});
});
