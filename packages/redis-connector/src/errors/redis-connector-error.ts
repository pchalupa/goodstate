/**
 * Base class of `@goodstate/redis-connector` errors.
 *
 * @example
 * import { RedisConnectorError } from "@goodstate/redis-connector/errors/redis-connector-error";
 *
 * sync.onError((error) => {
 * 	if (RedisConnectorError.is(error)) console.error("Can't read what Redis returned", error.message);
 * });
 */
export class RedisConnectorError extends Error {
	public override readonly name: string = "RedisConnectorError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
