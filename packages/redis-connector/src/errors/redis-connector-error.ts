/** Base class of `@goodstate/redis-connector` errors */
export class RedisConnectorError extends Error {
	public override readonly name: string = "RedisConnectorError";
}
