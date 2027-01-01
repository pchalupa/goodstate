import { object, Schema, string } from "@goodstate/schema";
import { ObjectShape } from "@goodstate/schema/object-shape";
import { JSONPointer } from "json-p3";
import { describe, expect, it } from "vitest";

import { createBoard, schema } from "../../tests/board";
import { PathUnresolvedError } from "../errors/path-unresolved-error";
import { type Location, locate } from "./location";

const state = createBoard().query((snapshot) => snapshot);

function find(path: string): Location {
	return locate(schema, state, JSONPointer.fromString(path));
}

describe("locate", () => {
	it("finds the whole state for the empty path", () => {
		expect(find("").value).toBe(state);
	});

	it("walks properties and indexes", () => {
		expect(find("/language").value).toBe("en");
		expect(find("/boards/0/name").value).toBe("Roadmap");
		expect(find("/boards/0/tickets/0/labels/1").value).toBe("ui");
		expect(find("/boards/0/tickets/0/owner/passkeys/1/credentialId").value).toBe("k2");
	});

	it("records the shape, the place and the parent of what it finds", () => {
		const row = find("/boards/0/tickets/1");

		expect(ObjectShape.is(row.shape)).toBe(true);
		expect(row.slot?.index).toBe(1);
		expect(row.parent?.name).toBe("tickets");
		expect(find("").parent).toBeUndefined();
	});

	it("writes the path it walked, escaping a slash or a tilde in a property name", () => {
		const odd = new Schema({ "a/b": object({ "c~d": string() }) });

		expect(find("").path).toBe("");
		expect(find("/boards/0/tickets/1/owner/passkeys").path).toBe("/boards/0/tickets/1/owner/passkeys");
		expect(locate(odd, { "a/b": { "c~d": "x" } }, JSONPointer.fromString("/a~1b/c~0d")).path).toBe("/a~1b/c~0d");
	});

	it.each([
		["/nope", '/nope: unknown property "nope". Properties: boards, language.'],
		["/", '/: unknown property "". Properties: boards, language.'],
		["/constructor", 'unknown property "constructor"'],
		["/__proto__", 'unknown property "__proto__"'],
		["/boards/2", '/boards/2: "2" is not an index in /boards, which has length 2.'],
		["/boards/b1", '/boards/b1: "b1" is not an index in /boards, which has length 2.'],
		["/boards/-", '"-" is not an index in /boards'],
		["/boards/01", '"01" is not an index'],
		["/boards/-1", '"-1" is not an index'],
		["/boards/1.5", '"1.5" is not an index'],
		["/boards/1e0", '"1e0" is not an index'],
		["/boards/length", '"length" is not an index'],
		["/boards/", '"" is not an index'],
		["/language/x", '/language is one of "en", "cs" and has nothing below it.'],
	])("rejects %s", (path, reason) => {
		expect(() => find(path)).toThrow(PathUnresolvedError);
		expect(() => find(path)).toThrow(reason);
	});
});
