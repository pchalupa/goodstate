import { McpServerError } from "./mcp-server-error";

/** Raised when a tool input has a member of the wrong type, or asks for something its target can't take. */
export class InputInvalidError extends McpServerError {
	public override readonly name = "InputInvalidError";
}
