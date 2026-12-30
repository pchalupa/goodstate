import { McpServerError } from "./mcp-server-error";

/** Raised when a read returns more JSON text than the server allows, with advice on how to narrow it. */
export class ResultTooLongError extends McpServerError {
	public override readonly name = "ResultTooLongError";

	constructor(length: number, limit: number) {
		super(
			`The result is ${length} characters long, over the limit of ${limit}. Narrow the read: use a deeper path, select fewer properties, filter with where, or lower limit.`,
		);
	}
}
