import { SseConnectorError } from "./sse-connector-error";

/**
 * Raised when the server reports a `failure` event on the stream.
 *
 * @example
 * import { SseStreamError } from "@goodstate/sse-connector/errors/sse-stream-error";
 *
 * remote.onError((error) => {
 * 	if (SseStreamError.is(error) && error.fatal) console.error(`The server ended the stream: ${error.code}`);
 * });
 */
export class SseStreamError extends SseConnectorError {
	public override readonly name = "SseStreamError";
	/** Machine-readable reason the server sent, such as `revoked`. */
	public readonly code: string;
	/** Whether the failure ended the connection, which leaves the engine `disconnected`. */
	public readonly fatal: boolean;

	constructor(url: URL, code: string, message: string, fatal: boolean) {
		super(`${url} reported ${code}: ${message}`);
		this.code = code;
		this.fatal = fatal;
	}
}
