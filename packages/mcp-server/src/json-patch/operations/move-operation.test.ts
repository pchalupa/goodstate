import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { JSONPointer } from "json-p3";
import { describe, expect, it } from "vitest";

import { createBoard, exchange, replicate } from "../../../tests/board";
import { apply, read } from "../../../tests/patch";
import { OperationInvalidError } from "../../errors/operation-invalid-error";
import { MoveOperation } from "./move-operation";

const tickets = "/boards/0/tickets";
const labels = "/boards/0/tickets/0/labels";

describe("MoveOperation", () => {
	it("moves an element to an index counted after it was taken out, and to the end at -", () => {
		const store = createBoard();

		apply(store, [{ op: "replace", path: labels, value: ["a", "b", "c", "d"] }]);

		expect(apply(store, [{ op: "move", from: `${labels}/0`, path: `${labels}/2` }])).toStrictEqual([
			{ op: "move", path: `${labels}/2` },
		]);
		expect(read(store, labels)).toStrictEqual(["b", "c", "a", "d"]);

		apply(store, [{ op: "move", from: `${labels}/1`, path: `${labels}/-` }]);

		expect(read(store, labels)).toStrictEqual(["b", "a", "d", "c"]);
	});

	it("leaves the state alone when from and path are the same", () => {
		const store = createBoard();
		const before = store.query((state) => state);

		apply(store, [{ op: "move", from: `${tickets}/0`, path: `${tickets}/0` }]);

		expect(store.query((state) => state)).toBe(before);
	});

	it("keeps the row inside one array, so another replica's edit to it survives a merge", () => {
		const first = createBoard();
		const second = replicate(first);

		apply(first, [{ op: "move", from: `${tickets}/1`, path: `${tickets}/0` }]);
		apply(second, [{ op: "replace", path: `${tickets}/1/title`, value: "Edited" }]);
		exchange(first, second);

		expect(read(first, tickets)).toMatchObject([{ id: "t2", title: "Edited" }, { id: "t1" }]);
		expect(read(second, tickets)).toStrictEqual(read(first, tickets));
	});

	it("moves an element to another array as a new element, and returns it", () => {
		const store = createBoard();
		const [applied] = apply(store, [{ op: "move", from: `${tickets}/1`, path: "/boards/1/tickets/-" }]);

		expect(applied).toMatchObject({ op: "move", path: "/boards/1/tickets/0", value: { id: "t2", title: "Second" } });
		expect(read(store, tickets)).toHaveLength(1);
		expect(read(store, "/boards/1/tickets/0/id")).toBe("t2");
	});

	it("applies nothing when the value doesn't fit where it moves to", () => {
		const store = createBoard();
		const before = store.query((state) => state);

		expect(() => apply(store, [{ op: "move", from: `${tickets}/1`, path: `${labels}/-` }])).toThrow(
			"value must be a string",
		);
		expect(store.query((state) => state)).toBe(before);
	});

	it("rejects a move into itself however the path is escaped", () => {
		const odd = new Schema({ "a~b": array(object({ nested: array(string()) })) });
		const store = new Store(odd);

		store.mutate((draft) => {
			draft["a~b"].push({ nested: [] }, { nested: [] });
		});

		expect(() =>
			store.mutate((draft) => {
				new MoveOperation(JSONPointer.fromString("/a~0b/0/nested/-"), JSONPointer.fromString("/a~b/0")).apply(
					odd,
					draft,
				);
			}),
		).toThrow("move can't put a value inside itself");
	});

	it("moves a scalar element to a property", () => {
		const store = createBoard();

		apply(store, [{ op: "move", from: `${labels}/0`, path: `${tickets}/0/title` }]);

		expect(read(store, `${tickets}/0/title`)).toBe("bug");
		expect(read(store, labels)).toStrictEqual(["ui"]);
	});

	it.each([
		[{ op: "move", from: "/language", path: `${labels}/-` }, "move needs an element of an array as from"],
		[{ op: "move", from: `${tickets}/0`, path: `${tickets}/0/comments/-` }, "move can't put a value inside itself"],
		[
			{ op: "move", from: `${tickets}/0`, path: `${tickets}/2` },
			'"2" is not an index in /boards/0/tickets, which has length 1.',
		],
		[{ op: "move", from: `${tickets}/5`, path: `${tickets}/0` }, '"5" is not an index'],
		[{ op: "move", from: `${tickets}/-`, path: `${tickets}/0` }, '"-" is not an index'],
	])("rejects %j", (operation, reason) => {
		expect(() => apply(createBoard(), [operation])).toThrow(OperationInvalidError);
		expect(() => apply(createBoard(), [operation])).toThrow(reason);
	});
});
