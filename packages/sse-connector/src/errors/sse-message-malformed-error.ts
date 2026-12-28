import { SseConnectorError } from "./sse-connector-error";

/**
 * Raised when a message doesn't have the shape the protocol requires, with the parsing error as its `cause`, if any.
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
	 * Creates the error with the message `<subject> is malformed.`.
	 *
	 * @param subject The malformed message, phrased to start a sentence, such as `The entries message`.
	 */
	constructor(subject: string, options?: ErrorOptions) {
		super(`${subject} is malformed.`, options);
	}
}
