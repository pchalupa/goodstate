import { McpServerError } from "./mcp-server-error";

export class TestFailedError extends McpServerError {
	public override readonly name = "TestFailedError";
}
