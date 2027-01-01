import { SseConnectorError } from "./sse-connector-error";

/**
 * Raised when a message violates the protocol. Parsing errors are available as `cause`.
 *
 * @example
 * import { SseMessageMalformedError } from "@goodstate/sse-connector/errors/sse-message-malformed-error";
 *
 * remote.onError((error) => {
 * 	if (SseMessageMalformedError.is(error)) console.warn("The server sent a malformed event", error.cause);
 * });
 */
export class SseMessageMalformedError extends SseConnectorError {
	public override readonly name = "SseMessageMalformedError";

	/**
	 * Formats the message as `<subject> is malformed.`
	 *
	 * @param subject Start with a capital letter, as in `The entries message`.
	 */
	constructor(subject: string, options?: ErrorOptions) {
		super(`${subject} is malformed.`, options);
	}
}
