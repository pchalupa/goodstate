import { describe, expect, it } from "vitest";

import { InputInvalidError } from "./input-invalid-error";
import { McpServerError } from "./mcp-server-error";
import { OperationInvalidError } from "./operation-invalid-error";
import { PathUnresolvedError } from "./path-unresolved-error";
import { TestFailedError } from "./test-failed-error";
import { ValueInvalidError } from "./value-invalid-error";

describe("McpServerError.is", () => {
	it("accepts instances of the class it's called on and its subclasses", () => {
		expect(McpServerError.is(new McpServerError("failed"))).toBe(true);
		expect(McpServerError.is(new PathUnresolvedError("/boards", "no row"))).toBe(true);
		expect(McpServerError.is(new InputInvalidError("path must be a string"))).toBe(true);
		expect(McpServerError.is(new ValueInvalidError("value", "must be a string, not 1."))).toBe(true);
		expect(McpServerError.is(new OperationInvalidError(0, "add", "/language", "add needs a value."))).toBe(true);
		expect(McpServerError.is(new TestFailedError("the value differs from the one given."))).toBe(true);
	});

	it("rejects superclass instances and other values", () => {
		expect(PathUnresolvedError.is(new McpServerError("failed"))).toBe(false);
		expect(McpServerError.is(new Error("failed"))).toBe(false);
	});
});

describe("PathUnresolvedError", () => {
	it("writes the path before the reason, and quotes an empty path", () => {
		expect(new PathUnresolvedError("/boards/0", "no row").message).toBe("/boards/0: no row");
		expect(new PathUnresolvedError("", "no row").message).toBe('"": no row');
	});
});

describe("ValueInvalidError", () => {
	it("writes the place in the input before the reason", () => {
		expect(new ValueInvalidError("value.title", "must be a string, not 42.").message).toBe(
			"value.title must be a string, not 42.",
		);
	});
});

describe("OperationInvalidError", () => {
	it("names the operation before the reason, and keeps the cause", () => {
		const cause = new ValueInvalidError("value", "must be a string, not 1.");
		const error = new OperationInvalidError(1, "replace", "/language", cause.message, { cause });

		expect(error.message).toBe("patch[1] (replace /language): value must be a string, not 1.");
		expect(error.cause).toBe(cause);
	});

	it("quotes an empty path", () => {
		expect(new OperationInvalidError(0, "remove", "", "remove needs an element of an array.").message).toBe(
			'patch[0] (remove ""): remove needs an element of an array.',
		);
	});
});
