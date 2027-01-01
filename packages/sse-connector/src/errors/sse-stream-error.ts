import { SseConnectorError } from "./sse-connector-error";

/**
 * Raised when the server sends a `failure` event.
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
	/** Machine-readable reason such as `revoked`. */
	public readonly code: string;
	/** A fatal failure disconnects the engine. */
	public readonly fatal: boolean;

	constructor(url: URL, code: string, message: string, fatal: boolean) {
		super(`${url} reported ${code}: ${message}`);
		this.code = code;
		this.fatal = fatal;
	}
}
