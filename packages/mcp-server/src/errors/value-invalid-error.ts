import { McpServerError } from "./mcp-server-error";

/** Raised when a value an agent sends doesn't fit the shape it would be written to. */
export class ValueInvalidError extends McpServerError {
	public override readonly name = "ValueInvalidError";

	constructor(trail: string, reason: string) {
		super(`${trail} ${reason}`);
	}
}
