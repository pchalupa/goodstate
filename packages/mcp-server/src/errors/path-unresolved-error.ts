import { McpServerError } from "./mcp-server-error";

export class PathUnresolvedError extends McpServerError {
	public override readonly name = "PathUnresolvedError";

	constructor(path: string, reason: string) {
		super(`${path || '""'}: ${reason}`);
	}
}
