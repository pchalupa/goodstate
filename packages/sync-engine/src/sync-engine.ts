import { Observable, type Unsubscribe } from "@goodstate/observable/observable";

import type { Entries, Connector } from "./connector";
import { SyncEngineNotConnectedError } from "./errors/sync-engine-not-connected-error";
import { Outbox } from "./outbox";
import type { Replica } from "./replica";
import { Session, type SessionState } from "./session";

/**
 * Syncs a replica with storage or another peer through one connector.
 *
 * Subscribe before `connect()`. After disconnection, call `retry()` to resume.
 *
 * @example
 * import { SseConnector } from "@goodstate/sse-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * const remote = new SyncEngine(store, new SseConnector(new URL("/sync", location.origin)));
 *
 * remote.onError((error) => console.error(error));
 * remote.connect();
 */
export class SyncEngine<Wire extends Connector = Connector> {
	/** The engine owns this connector's delegate and lifecycle. */
	public readonly connector: Wire;

	readonly #outbox: Outbox = new Outbox();
	readonly #session: Session = new Session();
	readonly #errorObservable: Observable<[unknown]> = new Observable();
	readonly #replica: Replica;

	/**
	 * Starts idle until `connect()`.
	 *
	 * @param connector Give each engine its own connector.
	 */
	constructor(replica: Replica, connector: Wire) {
		this.#replica = replica;
		this.connector = connector;

		const replicaRoots = Object.keys(replica.schema.properties);
		let unsubscribeFromReplicaChanges: Unsubscribe;

		this.#outbox.delegate = {
			outboxWillSend: async (roots) => {
				if (this.connected) await this.connector.send(this.#replica.encode(roots).data);
				else throw new SyncEngineNotConnectedError();
			},
			outboxDidFail: (error) => {
				if (this.connected) this.#errorObservable.notify(error);
			},
		};

		this.#session.delegate = {
			sessionWillOpen: async (signal) => {
				try {
					await this.connector.open(signal, replicaRoots);
				} catch (error) {
					if (!signal.aborted) {
						this.#errorObservable.notify(error);
						this.#session.drop();
					}
				}
			},
			sessionDidConnect: () => {
				this.#outbox.push(replicaRoots);

				unsubscribeFromReplicaChanges = this.#replica.onChange((roots) => this.#outbox.push(roots));
			},
			sessionDidClose: () => {
				unsubscribeFromReplicaChanges?.();
				this.connector.close();
			},
		};

		this.connector.delegate = {
			connectorDidReceive: (entries) => {
				if (this.connecting || this.connected) {
					try {
						this.#merge(entries);
					} catch (error) {
						this.#errorObservable.notify(error);
					}
				}
			},
			connectorDidReconnect: () => {
				if (this.connected) this.#outbox.push(replicaRoots);
			},
			connectorDidFail: (error) => this.#errorObservable.notify(error),
			connectorDidClose: () => this.#session.drop(),
		};
	}

	/** Current connection state. */
	public get state(): SessionState {
		return this.#session.state;
	}

	/** Waiting for the first `connect()`. */
	public get idle(): boolean {
		return this.#session.idle;
	}

	/** Opening the connection and loading initial state. */
	public get connecting(): boolean {
		return this.#session.connecting;
	}

	/** Ready to push changes. */
	public get connected(): boolean {
		return this.#session.connected;
	}

	/** Sync has stopped until `retry()` or `reconnect()`. */
	public get disconnected(): boolean {
		return this.#session.disconnected;
	}

	/** Permanently stopped by `dispose()`. */
	public get disposed(): boolean {
		return this.#session.disposed;
	}

	/** Starts the first connection. Only takes effect while idle. */
	public connect(): void {
		this.#session.connect();
	}

	/**
	 * Retries only when disconnected.
	 *
	 * @example
	 * document.addEventListener("visibilitychange", () => {
	 * 	if (document.visibilityState === "visible") remote.retry();
	 * });
	 */
	public retry(): void {
		this.#session.retry();
	}

	/**
	 * Opens a fresh connection from `connected` or `disconnected`, then pushes all roots after loading initial state.
	 *
	 * @example
	 * addEventListener("online", () => remote.reconnect());
	 */
	public reconnect(): void {
		if (this.connected) {
			this.#session.reopen();
		} else {
			this.#session.retry();
		}
	}

	/**
	 * Closes the connection permanently. Flush pending changes first if they must be delivered.
	 *
	 * @example
	 * try {
	 * 	await remote.flush();
	 * } finally {
	 * 	remote.dispose();
	 * }
	 */
	public dispose(): void {
		this.#session.dispose();
	}

	/**
	 * Waits for the initial load. An idle engine still needs `connect()`.
	 *
	 * @throws {Error} On disconnection. Subscribe to `onError` for the underlying failure.
	 * @throws {DOMException} With name `AbortError` on disposal.
	 * @throws The signal's reason if aborted. Only the wait is cancelled.
	 *
	 * @example
	 * remote.connect();
	 * await remote.ready({ signal: AbortSignal.timeout(5_000) });
	 */
	public ready({ signal }: { signal?: AbortSignal } = {}): Promise<void> {
		return new Promise((resolve, reject) => {
			signal?.throwIfAborted();

			const abortController = new AbortController();
			const signals = [abortController.signal];

			if (signal) signals.push(signal);

			const abortSignal = AbortSignal.any(signals);

			const settle = (state: SessionState) => {
				switch (state) {
					case "connected":
						resolve();
						abortController.abort();
						break;
					case "disconnected":
						reject(new Error("The sync engine disconnected"));
						abortController.abort();
						break;
					case "disposed":
						reject(new DOMException("The sync engine is disposed", "AbortError"));
						abortController.abort();
						break;
				}
			};

			abortSignal.addEventListener("abort", () => reject(abortSignal.reason), { once: true });
			this.#session.stateChangeObservable.subscribe(settle, { signal: abortSignal });
			settle(this.#session.state);
		});
	}

	/**
	 * Waits for changes made before this call, retrying pending roots from failed batches.
	 *
	 * Stop making changes before the final flush. Later edits can remain pending.
	 *
	 * @throws {SyncEngineNotConnectedError} If the engine isn't connected when the wait starts or ends.
	 * @throws The connector's error if the batch fails. A connected engine also reports it to `onError`.
	 *
	 * @example
	 * store.merge(entries);
	 * await remote.flush();
	 */
	public async flush(): Promise<void> {
		if (!this.connected) throw new SyncEngineNotConnectedError();

		await this.#outbox.flush();

		if (!this.connected) throw new SyncEngineNotConnectedError();
	}

	/**
	 * Reports future state transitions without replaying the current state.
	 *
	 * @example
	 * remote.onStateChange((state) => {
	 * 	if (state === "disconnected") setTimeout(() => remote.retry(), 5_000);
	 * });
	 */
	public onStateChange(listener: (state: SessionState) => void): Unsubscribe {
		return this.#session.stateChangeObservable.subscribe(listener);
	}

	/**
	 * Reports connection, send and merge failures. Subscribe before `connect()` to catch opening errors.
	 *
	 * Calling `flush()` or editing the replica inside the listener can trigger an immediate retry loop.
	 */
	public onError(listener: (error: unknown) => void): Unsubscribe {
		return this.#errorObservable.subscribe(listener);
	}

	#merge(entries: Entries): void {
		const known: Record<string, unknown> = {};

		for (const name of Object.keys(this.#replica.schema.properties)) {
			if (Object.hasOwn(entries, name)) known[name] = entries[name];
		}

		if (Object.keys(known).length > 0) this.#replica.merge(known);
	}
}
