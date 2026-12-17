import { SseConnectorError } from "./sse-connector-error";

/** Raised when a message doesn't have the shape the protocol requires, with the parsing error as its `cause`, if any. */
export class SseMessageMalformedError extends SseConnectorError {
	public override readonly name = "SseMessageMalformedError";

	constructor(subject: string, options?: ErrorOptions) {
		super(`${subject} is malformed.`, options);
	}
}
