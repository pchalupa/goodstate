import { describe, expect, it, vi } from "vitest";

import { createBoard } from "../../tests/board";
import { apply, read } from "../../tests/patch";
import { InputInvalidError } from "../errors/input-invalid-error";
import { OperationInvalidError } from "../errors/operation-invalid-error";
import { MutateTool } from "./mutate-tool";

const tickets = "/boards/0/tickets";
const labels = "/boards/0/tickets/0/labels";

describe("MutateTool", () => {
	it("applies the operations of the patch in order", () => {
		const store = createBoard();
		const patch = [
			{ op: "add", path: `${labels}/-`, value: "x" },
			{ op: "move", from: `${labels}/0`, path: `${labels}/1` },
			{ op: "remove", path: `${labels}/0` },
		];

		expect(new MutateTool(store).call({ patch }).structuredContent).toStrictEqual({
			operations: [
				{ op: "add", path: `${labels}/2`, value: "x" },
				{ op: "move", path: `${labels}/1` },
				{ op: "remove", path: `${labels}/0` },
			],
		});
		expect(store.query((state) => state)).toMatchObject({ boards: [{ tickets: [{ labels: ["bug", "x"] }, {}] }, {}] });
	});

	it("applies nothing and notifies no one when a test fails after an edit", () => {
		const store = createBoard();
		const before = store.query((state) => state);
		const listener = vi.fn();
		const patch = [
			{ op: "replace", path: "/language", value: "cs" },
			{ op: "test", path: "/boards/0/id", value: "b2" },
		];

		store.onChange(listener);

		expect(() => apply(store, patch)).toThrow(OperationInvalidError);
		expect(store.query((state) => state)).toBe(before);
		expect(listener).not.toHaveBeenCalled();
	});

	it("fails as a whole when a test of the row's id finds another row at a stale index", () => {
		const store = createBoard();
		const guarded = [
			{ op: "test", path: `${tickets}/1/id`, value: "t2" },
			{ op: "replace", path: `${tickets}/1/title`, value: "Agent" },
		];

		apply(store, [{ op: "add", path: `${tickets}/0`, value: { id: "t0" } }]);

		expect(() => apply(store, guarded)).toThrow('patch[0] (test /boards/0/tickets/1/id): the value is "t1", not "t2".');
		expect(read(store, `${tickets}/1/title`)).toBe("First");
	});

	it("names the path that doesn't resolve inside the operation's message", () => {
		expect(() => apply(createBoard(), [{ op: "replace", path: "/boards/9/name", value: "x" }])).toThrow(
			'patch[0] (replace /boards/9/name): /boards/9: "9" is not an index in /boards, which has length 2.',
		);
	});

	it.each([
		["text", "the input must be an object"],
		[{ patch: [] }, "patch must be a list with at least one operation"],
		[{ patch: ["add"] }, "patch[0] must be an object"],
		[{ patch: [{ op: "set", path: "/language" }] }, 'patch[0].op must be "add", "remove", "replace", "move" or "test"'],
		[{ patch: [{ op: "add" }] }, "patch[0].path must be a string"],
		[{ patch: [{ op: "move", path: "/a", from: 0 }] }, "patch[0].from must be a string"],
	])("rejects %j", (input, reason) => {
		expect(() => new MutateTool(createBoard()).call(input)).toThrow(InputInvalidError);
		expect(() => new MutateTool(createBoard()).call(input)).toThrow(reason);
	});
});
