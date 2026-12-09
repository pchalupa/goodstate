import { SseConnectorError } from "./sse-connector-error";

/** Raised when the server answers a push with a non-`2xx` status. */
export class SsePushError extends SseConnectorError {
	public override readonly name = "SsePushError";
	public readonly status: number;

	constructor(url: URL, status: number) {
		super(`Failed to push to ${url}: the server responded with status ${status}.`);
		this.status = status;
	}
}
