import type { Entries, Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";

import { type EntriesMessage, isEntriesMessage } from "./entries-message";

/**
 * Moves entries between browser tabs, windows and workers through a `BroadcastChannel`.
 *
 * @example
 * new SyncEngine(store, new BroadcastConnector("my-app")).connect();
 */
export class BroadcastConnector implements Connector {
	public delegate?: ConnectorDelegate;
	private readonly name: string;
	private channel?: BroadcastChannel;

	constructor(name = "goodstate-default") {
		this.name = name;
	}

	/** Joins the channel and delivers each entries message posted on it; there is no initial state. */
	public async open(): Promise<void> {
		this.channel = new BroadcastChannel(this.name);
		this.channel.onmessage = (event: MessageEvent<unknown>) => {
			if (isEntriesMessage(event.data)) this.delegate?.connectorDidReceive(event.data.entries);
		};
	}

	/** Posts the batch as one message. */
	public async send(entries: Entries): Promise<void> {
		const message: EntriesMessage = { type: "entries", entries };

		this.channel?.postMessage(message);
	}

	public close(): void {
		this.channel?.close();
		this.channel = undefined;
	}
}
