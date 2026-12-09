import { RedisConnectorError } from "./redis-connector-error";

/** Raised when a published message holds something other than a JSON object of entries. */
export class RedisMessageError extends RedisConnectorError {
	public override readonly name = "RedisMessageError";

	constructor(key: string) {
		super(`Expected a JSON object of entries on "${key}".`);
	}
}
