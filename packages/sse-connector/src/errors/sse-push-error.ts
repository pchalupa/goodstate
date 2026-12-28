import { SseConnectorError } from "./sse-connector-error";

/**
 * Raised when the server answers a push with a non-`2xx` status.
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
	/** HTTP status the server answered with. */
	public readonly status: number;
	/** Code of the `failure` message in the answer's body, or `undefined` when the body isn't one. */
	public readonly code?: string;

	constructor(url: URL, status: number, code?: string) {
		let message = `Failed to push to ${url}: the server responded with status ${status}`;

		if (code !== undefined) message += ` (${code})`;

		super(`${message}.`);
		this.status = status;
		this.code = code;
	}
}
