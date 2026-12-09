import type { Delegatable } from "@goodstate/observable";

/** Encoded entries keyed by root name, as `Replica.encode().data` returns them. */
export type Entries = Readonly<Record<string, unknown>>;

/** Moves batches of encoded entries between a `SyncEngine` and storage, another tab or a remote peer. */
export interface Connector extends Delegatable<ConnectorDelegate> {
	/**
	 * Connects, hands any initial state to `connectorDidReceive` and then resolves. Rejects when it can't connect.
	 * `signal` aborts when the engine closes the connection, and `roots` names the replica's schema roots.
	 */
	open(signal: AbortSignal, roots: readonly string[]): Promise<void>;
	/** Sends one batch and rejects when it doesn't get through. The engine waits for each batch to settle before it sends the next. */
	send(entries: Entries): Promise<void>;
	/** Ends the connection without calling `connectorDidClose`, and settles sends in flight so the next connection can send. */
	close(): void;
}

/** Receives what a `Connector` reports. */
export interface ConnectorDelegate {
	/** Called with every batch that arrives, including the initial state. */
	connectorDidReceive(entries: Entries): void;
	/** Called once the connector has reconnected or reloaded by itself and delivered its state again. */
	connectorDidReconnect(): void;
	/** Called with a problem the connector recovered from. */
	connectorDidFail(error: unknown): void;
	/** Called when the connector gives up on the connection. */
	connectorDidClose(): void;
}
