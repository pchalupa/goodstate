import { RedisConnectorError } from "./redis-connector-error";

/**
 * Raised when `HGETALL` replies something other than a flat array of strings.
 *
 * @example
 * import { RedisReplyError } from "@goodstate/redis-connector/errors/redis-reply-error";
 *
 * sync.onError((error) => {
 * 	if (RedisReplyError.is(error)) console.error(error.message); // asks for `automaticDeserialization: false`
 * });
 */
export class RedisReplyError extends RedisConnectorError {
	public override readonly name = "RedisReplyError";

	constructor(key: string) {
		super(
			`Expected the fields of "${key}" as a flat array of strings. Create the Upstash client with \`automaticDeserialization: false\`.`,
		);
	}
}
