import type { Entries, Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";

import { type EntriesMessage, isEntriesMessage } from "./entries-message";

/**
 * Connector that moves entries between the tabs, windows and workers of one origin through a `BroadcastChannel`.
 *
 * The channel holds no state, so a context that joins receives only what the others post afterwards. Pair it with a
 * persisting connector such as `IndexDbConnector`.
 *
 * @example
 * import { BroadcastConnector } from "@goodstate/broadcast-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * new SyncEngine(store, new BroadcastConnector("my-app")).connect();
 */
export class BroadcastConnector implements Connector {
	/** Receiver of this connector's reports, set by the `SyncEngine` that drives it. */
	public delegate?: ConnectorDelegate;
	private readonly name: string;
	private channel?: BroadcastChannel;

	/**
	 * Creates a connector that joins the channel named `name` once the engine connects.
	 *
	 * @param name Channel name. The default, `goodstate-default`, is shared by every app on the origin.
	 */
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

	/** Leaves the channel, after which `send` posts nothing until the next `open`. */
	public close(): void {
		this.channel?.close();
		this.channel = undefined;
	}
}
