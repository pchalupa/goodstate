import { SseConnectorError } from "./sse-connector-error";

/**
 * Raised when a push receives an HTTP status outside `2xx`.
 *
 * @example
 * import { SsePushError } from "@goodstate/sse-connector/errors/sse-push-error";
 *
 * remote.onError((error) => {
 * 	if (SsePushError.is(error) && error.status === 401) location.assign("/sign-in");
 * });
 */
export class SsePushError extends SseConnectorError {
	public override readonly name = "SsePushError";
	/** HTTP response status. */
	public readonly status: number;
	/** Server failure code, if the response contains a valid `failure` body. */
	public readonly code?: string;

	constructor(url: URL, status: number, code?: string) {
		let message = `Failed to push to ${url}: the server responded with status ${status}`;

		if (code !== undefined) message += ` (${code})`;

		super(`${message}.`);
		this.status = status;
		this.code = code;
	}
}
