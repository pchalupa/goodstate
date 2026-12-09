import { RedisConnectorError } from "./redis-connector-error";

/** Raised when `HGETALL` replies something other than a flat array of strings. */
export class RedisReplyError extends RedisConnectorError {
	public override readonly name = "RedisReplyError";

	constructor(key: string) {
		super(
			`Expected the fields of "${key}" as a flat array of strings. Create the Upstash client with \`automaticDeserialization: false\`.`,
		);
	}
}
