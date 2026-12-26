import { SseConnectorError } from "./sse-connector-error";

/** Raised when the stream closes for good before its first `snapshot` arrives. */
export class SseSubscribeError extends SseConnectorError {
	public override readonly name = "SseSubscribeError";

	constructor(url: URL) {
		super(`Failed to subscribe to ${url}: the stream closed before the first snapshot.`);
	}
}
