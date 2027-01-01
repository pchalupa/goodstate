import { describe, expect, it } from "vitest";

import { createBoard } from "../../tests/board";
import { InputInvalidError } from "../errors/input-invalid-error";
import { QueryTool } from "./query-tool";

const state = createBoard().query((snapshot) => snapshot);
const tool = new QueryTool({ query: (selector) => selector(state) });

/** Reads from any state, whatever a schema would say. */
function readFrom(value: unknown, jsonpath: string): unknown {
	return new QueryTool({ query: (selector) => selector(value) }).call({ jsonpath }).structuredContent;
}

function read(jsonpath: string): unknown {
	return tool.call({ jsonpath }).structuredContent;
}

describe("QueryTool", () => {
	it("returns the whole state for the root", () => {
		expect(read("$")).toStrictEqual({ nodes: [{ path: "", value: state }] });
	});

	it("returns each match with its JSON Pointer", () => {
		expect(read("$.boards[*].name")).toStrictEqual({
			nodes: [
				{ path: "/boards/0/name", value: "Roadmap" },
				{ path: "/boards/1/name", value: "Backlog" },
			],
		});
	});

	it("filters, slices and picks members as RFC 9535 defines", () => {
		expect(read("$.boards[?@.id == 'b1'].tickets[?@.status == 'done']['id', 'title']")).toStrictEqual({
			nodes: [
				{ path: "/boards/0/tickets/1/id", value: "t2" },
				{ path: "/boards/0/tickets/1/title", value: "Second" },
			],
		});
		expect(read("$.boards[0].tickets[0:1].id")).toStrictEqual({
			nodes: [{ path: "/boards/0/tickets/0/id", value: "t1" }],
		});
		expect(read("$..labels[?@ == 'ui']")).toStrictEqual({
			nodes: [{ path: "/boards/0/tickets/0/labels/1", value: "ui" }],
		});
		expect(read("$.boards[?length(@.tickets) > 1].id")).toStrictEqual({
			nodes: [{ path: "/boards/0/id", value: "b1" }],
		});
	});

	it("finds a text with a case-sensitive pattern, and a value in a list", () => {
		const first = { nodes: [{ path: "/boards/0/tickets/0/id", value: "t1" }] };

		expect(read("$.boards[*].tickets[?search(@.title, '^[Ff]')].id")).toStrictEqual(first);
		expect(read("$.boards[*].tickets[?match(@.title, 'Fi.*')].id")).toStrictEqual(first);
		expect(read("$.boards[*].tickets[?match(@.title, 'Fi')].id")).toStrictEqual({ nodes: [] });
		expect(read("$.boards[*].tickets[?search(@.title, 'first')].id")).toStrictEqual({ nodes: [] });
		expect(read("$.boards[*].tickets[?@.labels[?@ == 'bug']].id")).toStrictEqual(first);
	});

	it("skips a value that isn't a text, and matches nothing with a pattern that isn't one", () => {
		expect(read("$..[?search(@.title, 'First')].id")).toStrictEqual({
			nodes: [{ path: "/boards/0/tickets/0/id", value: "t1" }],
		});
		expect(read("$.boards[*].tickets[?search(@.title, @.estimate)]")).toStrictEqual({ nodes: [] });
	});

	it.each([
		["search(@.title, '(?i)first')", 'search() can\'t use the pattern "(?i)first"'],
		["match(@.title, '(?i)first')", 'match() can\'t use the pattern "(?i)first"'],
		["search(@.title, '\\\\d+')", 'search() can\'t use the pattern "\\\\d+"'],
		["search(@.title, '[')", 'search() can\'t use the pattern "["'],
		["search(@.labels, '(?i)bug')", 'search() can\'t use the pattern "(?i)bug"'],
	])("rejects the pattern in %s", (filter, reason) => {
		expect(() => read(`$.boards[*].tickets[?${filter}]`)).toThrow(InputInvalidError);
		expect(() => read(`$.boards[*].tickets[?${filter}]`)).toThrow(`jsonpath: ${reason}`);
	});

	it("returns no nodes when nothing matches", () => {
		expect(read("$.nope")).toStrictEqual({ nodes: [] });
		expect(read("$..['__proto__']")).toStrictEqual({ nodes: [] });
	});

	it("escapes a member name in the pointer", () => {
		expect(readFrom({ "a/b": { "c~d": 1 } }, "$['a/b']['c~d']")).toStrictEqual({
			nodes: [{ path: "/a~1b/c~0d", value: 1 }],
		});
	});

	it.each([
		["text", "the input must be an object"],
		[{}, "jsonpath must be a string"],
		[{ jsonpath: 1 }, "jsonpath must be a string"],
		[{ jsonpath: "$.boards[" }, "jsonpath: unexpected end of query"],
		[{ jsonpath: "boards" }, "jsonpath: expected '$'"],
		[{ jsonpath: "$.boards[?@.name =~ 'x']" }, "jsonpath: "],
	])("rejects %j", (input, reason) => {
		expect(() => tool.call(input)).toThrow(InputInvalidError);
		expect(() => tool.call(input)).toThrow(reason);
	});

	it("rejects a state that isn't JSON", () => {
		expect(() => readFrom({ at: new Date(0) }, "$")).toThrow(InputInvalidError);
		expect(() => readFrom({ at: new Date(0) }, "$")).toThrow("the state isn't JSON");
	});

	it("rejects an expression that fails while it runs", () => {
		let deep: unknown = "end";

		for (let level = 0; level < 150; level += 1) deep = [deep];

		expect(() => readFrom(deep, "$..*")).toThrow(InputInvalidError);
		expect(() => readFrom(deep, "$..*")).toThrow("jsonpath: recursion limit reached");
	});
});
