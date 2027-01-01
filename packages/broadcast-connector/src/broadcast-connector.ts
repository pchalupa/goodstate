import type { Entries, Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";

import { type EntriesMessage, isEntriesMessage } from "./entries-message";

/**
 * Shares new changes between tabs, windows and workers on the same origin.
 *
 * Late joiners get no history. Pair with `IndexDbConnector` for persistence.
 *
 * @example
 * import { BroadcastConnector } from "@goodstate/broadcast-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * new SyncEngine(store, new BroadcastConnector("my-app")).connect();
 */
export class BroadcastConnector implements Connector {
	/** Set by the `SyncEngine` that owns this connector. */
	public delegate?: ConnectorDelegate;

	readonly #name: string;
	#channel?: BroadcastChannel;

	/**
	 * Joins the channel on connection.
	 *
	 * @param name Defaults to `goodstate-default`, shared across apps on the origin.
	 */
	constructor(name = "goodstate-default") {
		this.#name = name;
	}

	/** Starts listening without loading an initial snapshot. */
	public async open(): Promise<void> {
		this.#channel = new BroadcastChannel(this.#name);
		this.#channel.onmessage = (event: MessageEvent<unknown>) => {
			if (isEntriesMessage(event.data)) this.delegate?.connectorDidReceive(event.data.entries);
		};
	}

	/** Posts one message per batch. */
	public async send(entries: Entries): Promise<void> {
		const message: EntriesMessage = { type: "entries", entries };

		this.#channel?.postMessage(message);
	}

	/** Leaves the channel. Sends are ignored until the next `open`. */
	public close(): void {
		this.#channel?.close();
		this.#channel = undefined;
	}
}
