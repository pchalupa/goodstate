import { RedisConnectorError } from "./redis-connector-error";

/**
 * Raised when a published message holds something other than a JSON object of entries.
 *
 * @example
 * import { RedisMessageError } from "@goodstate/redis-connector/errors/redis-message-error";
 *
 * sync.onError((error) => {
 * 	if (RedisMessageError.is(error)) console.warn("Skipped a message another publisher sent", error.message);
 * });
 */
export class RedisMessageError extends RedisConnectorError {
	public override readonly name = "RedisMessageError";

	constructor(key: string) {
		super(`Expected a JSON object of entries on "${key}".`);
	}
}
