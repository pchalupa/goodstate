import { SseConnectorError } from "./sse-connector-error";

/** Raised when the server reports a `failure` event on the stream. */
export class SseStreamError extends SseConnectorError {
	public override readonly name = "SseStreamError";
	public readonly code: string;
	public readonly fatal: boolean;

	constructor(url: URL, code: string, message: string, fatal: boolean) {
		super(`${url} reported ${code}: ${message}`);
		this.code = code;
		this.fatal = fatal;
	}
}
