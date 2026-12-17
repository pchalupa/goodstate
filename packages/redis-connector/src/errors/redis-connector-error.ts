/** Base class of `@goodstate/redis-connector` errors */
export class RedisConnectorError extends Error {
	public override readonly name: string = "RedisConnectorError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
