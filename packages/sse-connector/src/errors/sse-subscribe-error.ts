import { SseConnectorError } from "./sse-connector-error";

/**
 * Raised when the stream closes for good before its first `snapshot` arrives.
 *
 * @example
 * import { SseSubscribeError } from "@goodstate/sse-connector/errors/sse-subscribe-error";
 *
 * remote.onError((error) => {
 * 	if (SseSubscribeError.is(error)) console.error("The sync server didn't open the stream", error.message);
 * });
 */
export class SseSubscribeError extends SseConnectorError {
	public override readonly name = "SseSubscribeError";

	constructor(url: URL) {
		super(`Failed to subscribe to ${url}: the stream closed before the first snapshot.`);
	}
}
