import type { Delegatable } from "@goodstate/observable";

/**
 * Encoded roots keyed by name. Forward them unchanged or round-trip them through JSON.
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
 * Connects a replica to storage or another peer through a `SyncEngine`.
 *
 * @example
 * import type { Connector, Entries } from "@goodstate/sync-engine/connector";
 *
 * let saved: Entries = {};
 * const memory: Connector = {
 * 	async open() {
 * 		this.delegate?.connectorDidReceive(saved);
 * 	},
 * 	async send(entries) {
 * 		saved = { ...saved, ...entries };
 * 	},
 * 	close() {},
 * };
 */
export interface Connector extends Delegatable<ConnectorDelegate> {
	/**
	 * Call `connectorDidReceive` with any initial state before resolving, then expect a full push. Reject on
	 * connection failure.
	 *
	 * @param signal Aborts before the engine calls `close()`.
	 * @param roots Schema roots to load from storage.
	 */
	open(signal: AbortSignal, roots: readonly string[]): Promise<void>;
	/** Reject on delivery failure. The engine waits for this batch before sending another. */
	send(entries: Entries): Promise<void>;
	/** Settle pending sends and close without reporting `connectorDidClose`. */
	close(): void;
}

/**
 * Receives connector events on behalf of the `SyncEngine`.
 *
 * @example
 * import type { ConnectorDelegate } from "@goodstate/sync-engine/connector";
 *
 * const delegate: ConnectorDelegate = {
 * 	connectorDidReceive: (entries) => console.log(Object.keys(entries)),
 * 	connectorDidReconnect: () => console.log("reconnected"),
 * 	connectorDidFail: (error) => console.warn(error),
 * 	connectorDidClose: () => console.log("closed"),
 * };
 * connector.delegate = delegate;
 */
export interface ConnectorDelegate {
	/** Delivers an incoming batch, including any initial state, for merging. */
	connectorDidReceive(entries: Entries): void;
	/** Triggers a full push after the connector reconnects and delivers fresh state. */
	connectorDidReconnect(): void;
	/** Forwards a recoverable failure to `onError`. */
	connectorDidFail(error: unknown): void;
	/** Moves the engine to `disconnected` when the connector gives up. */
	connectorDidClose(): void;
}
