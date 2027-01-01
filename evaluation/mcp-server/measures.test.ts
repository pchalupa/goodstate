import { describe, expect, it } from "vitest";

import { measure } from "./measures.ts";

const query = { tool: "query", input: { jsonpath: "$" }, result: "12345", refused: false };
const test = { op: "test", path: "/boards/0/id", value: "b1" };
const rename = { op: "replace", path: "/boards/0/name", value: "x" };

/** Makes a call of `mutate` with the operations. */
const mutate = (...patch: object[]) => ({ tool: "mutate", input: { patch }, result: "ok", refused: false });

describe("measure", () => {
	it("counts the calls, the refused ones and the characters the agent read", () => {
		expect(measure([query, { ...query, refused: true, result: "no" }])).toStrictEqual({
			calls: 2,
			refused: 1,
			read: 7,
			patches: 0,
			guarded: 0,
		});
	});

	it("counts a patch that uses an index, and whether it has a test", () => {
		expect(measure([mutate(rename), mutate(test, rename)])).toMatchObject({ patches: 2, guarded: 1 });
	});

	it("counts an index in from as well", () => {
		const move = { op: "move", from: "/boards/1", path: "/boards/-" };

		expect(measure([mutate(move)])).toMatchObject({ patches: 1, guarded: 0 });
	});

	it("leaves out a patch that uses no index, and one that isn't a patch", () => {
		const add = { op: "add", path: "/boards/-", value: { name: "Launch" } };

		expect(measure([mutate(add), { ...query, tool: "mutate", input: "text" }])).toMatchObject({
			patches: 0,
			guarded: 0,
		});
	});
});
