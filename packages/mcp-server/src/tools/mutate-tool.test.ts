import { describe, expect, it } from "vitest";

import { createBoard } from "../../tests/board";
import { InputInvalidError } from "../errors/input-invalid-error";
import { MutateTool } from "./mutate-tool";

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

	it.each([
		["text", "the input must be an object"],
		[{ patch: [] }, "patch must be a list with at least one operation"],
		[{ patch: ["add"] }, "patch[0] must be an object"],
		[
			{ patch: [{ op: "set", path: "/language" }] },
			'patch[0].op must be "add", "remove", "replace", "move", "copy" or "test"',
		],
		[{ patch: [{ op: "add" }] }, "patch[0].path must be a string"],
		[{ patch: [{ op: "move", path: "/a", from: 0 }] }, "patch[0].from must be a string"],
	])("rejects %j", (input, reason) => {
		expect(() => new MutateTool(createBoard()).call(input)).toThrow(InputInvalidError);
		expect(() => new MutateTool(createBoard()).call(input)).toThrow(reason);
	});
});
