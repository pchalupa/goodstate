import { SseConnectorError } from "./sse-connector-error";

/** Raised when the server answers a push with a non-`2xx` status, with the `code` of the failure its body reports. */
export class SsePushError extends SseConnectorError {
	public override readonly name = "SsePushError";
	public readonly status: number;
	public readonly code?: string;

	constructor(url: URL, status: number, code?: string) {
		let message = `Failed to push to ${url}: the server responded with status ${status}`;

		if (code !== undefined) message += ` (${code})`;

		super(`${message}.`);
		this.status = status;
		this.code = code;
	}
}
