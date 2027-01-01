import { McpServerError } from "./mcp-server-error";

export class InputInvalidError extends McpServerError {
	public override readonly name = "InputInvalidError";
}
