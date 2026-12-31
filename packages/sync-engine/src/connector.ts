import type { Delegatable } from "@goodstate/observable";

/**
 * Encoded entries keyed by root name, as `Replica.encode(roots).data` returns them.
 *
 * Connectors treat each entry as opaque: they store or send it as it is, and a JSON round trip keeps it intact.
 *
 * @example
 * import type { Entries } from "@goodstate/sync-engine/connector";
 *
 * function save(entries: Entries): void {
 * 	for (const [root, entry] of Object.entries(entries)) sessionStorage.setItem(root, JSON.stringify(entry));
 * }
 */
export type Entries = Readonly<Record<string, unknown>>;

/**
 * Transport that moves batches of encoded entries between a `SyncEngine` and storage, another tab or a remote peer.
 *
 * @example
 * import { SyncEngine } from "@goodstate/sync-engine";
 * import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";
 *
 * class HttpConnector implements Connector {
 * 	public delegate?: ConnectorDelegate;
 * 	private signal?: AbortSignal;
 *
 * 	public async open(signal: AbortSignal): Promise<void> {
 * 		this.signal = signal;
 *
 * 		const response = await fetch("/state", { signal });
 *
 * 		if (!response.ok) throw new Error(`Loading failed with status ${response.status}`);
 *
 * 		this.delegate?.connectorDidReceive(await response.json());
 * 	}
 *
 * 	public async send(entries: Entries): Promise<void> {
 * 		const response = await fetch("/state", { method: "PATCH", body: JSON.stringify(entries), signal: this.signal });
 *
 * 		if (!response.ok) throw new Error(`Saving failed with status ${response.status}`);
 * 	}
 *
 * 	public close(): void {}
 * }
 *
 * new SyncEngine(store, new HttpConnector()).connect();
 */
export interface Connector extends Delegatable<ConnectorDelegate> {
	/**
	 * Connects, hands any initial state to `connectorDidReceive`, then resolves, or rejects when it can't connect.
	 *
	 * Resolving connects the engine, which then pushes its full state, so deliver the initial state before resolving.
	 *
	 * @param signal Aborts when the engine closes this connection, before it calls `close()`.
	 * @param roots Names of the replica's schema roots, for a storage connector to read.
	 */
	open(signal: AbortSignal, roots: readonly string[]): Promise<void>;
	/**
	 * Sends one batch, and rejects when it doesn't get through.
	 *
	 * The engine waits for each batch to settle before it sends the next, so a connector needn't order its writes.
	 */
	send(entries: Entries): Promise<void>;
	/** Ends the connection without calling `connectorDidClose`, and settles sends in flight so the next one can send. */
	close(): void;
}

/**
 * Receiver of what a {@link Connector} reports, which the `SyncEngine` driving the connector sets as its `delegate`.
 *
 * @example
 * import type { ConnectorDelegate } from "@goodstate/sync-engine/connector";
 *
 * const delegate: ConnectorDelegate = {
 * 	connectorDidReceive: (entries) => console.log("received", Object.keys(entries)),
 * 	connectorDidReconnect: () => console.log("reconnected"),
 * 	connectorDidFail: (error) => console.warn(error),
 * 	connectorDidClose: () => console.log("gave up"),
 * };
 *
 * connector.delegate = delegate; // drives the connector without an engine, as its tests do
 * await connector.open(new AbortController().signal, ["todos"]);
 */
export interface ConnectorDelegate {
	/** Reports every batch that arrives, including the initial state, for the engine to merge in one change. */
	connectorDidReceive(entries: Entries): void;
	/**
	 * Reports that the connector reconnected or reloaded by itself and delivered its state again, so the engine pushes
	 * its full state.
	 */
	connectorDidReconnect(): void;
	/** Reports a problem the connector recovered from, which the engine passes to `onError`. */
	connectorDidFail(error: unknown): void;
	/** Reports that the connector gave up on the connection, which leaves the engine `disconnected`. */
	connectorDidClose(): void;
}
