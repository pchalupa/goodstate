import { JSONPointerSyntaxError } from "json-p3";
import { describe, expect, it } from "vitest";

import { InputInvalidError } from "../errors/input-invalid-error";
import { createOperation } from "./create-operation";

describe("createOperation", () => {
	it.each([null, "", 0, false])("takes %j as a given value", (value) => {
		expect(createOperation({ op: "test", path: "/language", value }, "patch[0]").op).toBe("test");
	});

	it.each([
		["add", "patch[0] must be an object"],
		[{ op: "set", path: "/language" }, 'patch[0].op must be "add", "remove", "replace", "move" or "test"'],
		[{ op: "remove" }, 'patch[0].path must be a string that is empty or starts with "/"'],
		[{ op: "move", path: "/boards/0" }, 'patch[0].from must be a string that is empty or starts with "/"'],
		[{ op: "add", path: "/boards/-" }, "patch[0].value is missing"],
		[{ op: "replace", path: "/language" }, "patch[0].value is missing"],
		[{ op: "test", path: "/language" }, "patch[0].value is missing"],
	])("rejects %j", (entry, reason) => {
		expect(() => createOperation(entry, "patch[0]")).toThrow(InputInvalidError);
		expect(() => createOperation(entry, "patch[0]")).toThrow(reason);
	});

	it.each([
		{ op: "remove", path: "boards/0" },
		{ op: "move", path: "/boards/0", from: "boards/1" },
	])("rejects a pointer without a leading slash in %j", (entry) => {
		expect(() => createOperation(entry, "patch[0]")).toThrow(JSONPointerSyntaxError);
	});
});
