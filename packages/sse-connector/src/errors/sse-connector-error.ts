/** Base class of `@goodstate/sse-connector` errors */
export class SseConnectorError extends Error {
	public override readonly name: string = "SseConnectorError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
