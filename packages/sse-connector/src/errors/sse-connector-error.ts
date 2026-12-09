/** Base class of `@goodstate/sse-connector` errors */
export class SseConnectorError extends Error {
	public override readonly name: string = "SseConnectorError";
}
