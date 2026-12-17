import { assertPlainObject } from "@goodstate/guards/assert-plain-object";
import { assertString } from "@goodstate/guards/assert-string";
import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";

import { SsePushError } from "./errors/sse-push-error";
import { EventStream } from "./event-stream";

/**
 * Moves entries over server-sent events: an `entries` event stream down and one `POST` per batch up, both at one URL.
 *
 * @example
 * const remote = new SyncEngine(store, new SseConnector(new URL("https://example.com/sync")));
 *
 * remote.onError((error) => console.error(error));
 * remote.connect();
 */
export class SseConnector implements Connector {
	public delegate?: ConnectorDelegate;
	private readonly url: URL;
	private stream: EventStream;
	private signal?: AbortSignal;

	constructor(url: URL) {
		this.url = url;
		this.stream = new EventStream(this.url, "entries");
		this.stream.delegate = {
			eventStreamDidReceive: (data) => {
				assertString(data);

				const entries: unknown = JSON.parse(data);

				assertPlainObject(entries, `Unexpected event from ${this.url}`);

				this.delegate?.connectorDidReceive(entries);
			},
			eventStreamDidReconnect: () => this.delegate?.connectorDidReconnect(),
			eventStreamDidFail: (error) => this.delegate?.connectorDidFail(error),
			eventStreamDidClose: () => this.delegate?.connectorDidClose(),
		};
	}

	/** Opens the stream and keeps `signal` for pushes, so closing the connection aborts the ones in flight. */
	public async open(signal: AbortSignal): Promise<void> {
		this.signal = signal;
		await this.stream.open(signal);
	}

	public close(): void {
		this.stream.close();
	}

	public async send(entries: Entries): Promise<void> {
		const signal = this.signal;
		const json = JSON.stringify(entries);
		const headers = new Headers({ "Content-Type": "application/json", Accept: "application/json" });
		let body: ArrayBuffer | string = json;

		if (typeof CompressionStream === "function") {
			body = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
			headers.append("Content-Encoding", "gzip");
		}

		const response = await fetch(this.url, { method: "POST", headers, body, signal });

		if (!response.ok) throw new SsePushError(this.url, response.status);
	}
}
