import { McpServerError } from "./mcp-server-error";

export class ValueInvalidError extends McpServerError {
	public override readonly name = "ValueInvalidError";

	constructor(trail: string, reason: string) {
		super(`${trail} ${reason}`);
	}
}
