import { assertPlainObject } from "@goodstate/guards/assert-plain-object";
import { assertString } from "@goodstate/guards/assert-string";
import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";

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

	public async open(signal: AbortSignal): Promise<void> {
		await this.stream.open(signal);
	}

	public close(): void {
		this.stream.close();
	}

	public async send(entries: Entries): Promise<void> {
		const response = await fetch(this.url, {
			method: "POST",
			headers: { "Content-Type": "application/json", Accept: "application/json" },
			body: JSON.stringify(entries),
		});

		if (!response.ok) throw new Error(`Failed to push to ${this.url}`);
	}
}
