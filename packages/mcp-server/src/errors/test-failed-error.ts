import { McpServerError } from "./mcp-server-error";

/** Raised when a `test` operation finds a value other than the one the patch expects. */
export class TestFailedError extends McpServerError {
	public override readonly name = "TestFailedError";
}
