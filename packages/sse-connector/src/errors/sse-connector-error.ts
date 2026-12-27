/**
 * Base class of `@goodstate/sse-connector` errors.
 *
 * @example
 * import { SseConnectorError } from "@goodstate/sse-connector/errors/sse-connector-error";
 *
 * remote.onError((error) => {
 * 	if (SseConnectorError.is(error)) console.warn("The sync server failed", error.message);
 * 	else console.error(error);
 * });
 */
export class SseConnectorError extends Error {
	public override readonly name: string = "SseConnectorError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
