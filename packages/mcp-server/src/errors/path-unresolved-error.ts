import { McpServerError } from "./mcp-server-error";

/** Raised when a path doesn't lead to a value in the state. */
export class PathUnresolvedError extends McpServerError {
	public override readonly name = "PathUnresolvedError";

	constructor(path: string, reason: string) {
		super(`${path || '""'}: ${reason}`);
	}
}
