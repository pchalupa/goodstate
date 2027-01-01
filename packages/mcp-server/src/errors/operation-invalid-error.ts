import { McpServerError } from "./mcp-server-error";

export class OperationInvalidError extends McpServerError {
	public override readonly name = "OperationInvalidError";

	constructor(index: number, op: string, path: string, reason: string, options?: ErrorOptions) {
		super(`patch[${index}] (${op} ${path || '""'}): ${reason}`, options);
	}
}
