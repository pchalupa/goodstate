import { McpServerError } from "./mcp-server-error";

/** Raised when one operation of a `mutate` call can't be applied, naming it so the agent knows which one to fix. */
export class OperationInvalidError extends McpServerError {
	public override readonly name = "OperationInvalidError";

	constructor(index: number, op: string, path: string, reason: string, options?: ErrorOptions) {
		super(`operations[${index}] (${op} ${path || '""'}): ${reason}`, options);
	}
}
