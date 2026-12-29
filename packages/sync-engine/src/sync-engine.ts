import { Observable, type Unsubscribe } from "@goodstate/observable/observable";

import type { Entries, Connector } from "./connector";
import { SyncEngineNotConnectedError } from "./errors/sync-engine-not-connected-error";
import { Outbox } from "./outbox";
import type { Replica } from "./replica";
import { Session, type SessionState } from "./session";

/**
 * Engine that keeps a {@link Replica} in sync with storage, another tab or a remote peer through a {@link Connector}.
 *
 * A new engine is idle: add the `onError` and `onStateChange` listeners first, then call `connect()`. It never retries
 * by itself, so call `retry()` once it's `disconnected`.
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
	/**
	 * The connector this engine drives, typed as the one passed to the constructor.
	 *
	 * Its `delegate` and its `open`, `send` and `close` calls belong to the engine.
	 */
	public readonly connector: Wire;

	readonly #outbox: Outbox = new Outbox();
	readonly #session: Session = new Session();
	readonly #errorObservable: Observable<[unknown]> = new Observable();
	readonly #replica: Replica;

	/**
	 * Creates an idle engine, which loads and saves nothing until `connect()`.
	 *
	 * @param connector Connector no other engine uses, since the engine takes over its `delegate`.
	 */
	constructor(replica: Replica, connector: Wire) {
		this.#replica = replica;
		this.connector = connector;

		let unsubscribeFromReplicaChanges: Unsubscribe;

		this.#outbox.delegate = {
			outboxWillSend: async (entries) => {
				if (this.connected) await this.connector.send(entries);
				else throw new SyncEngineNotConnectedError();
			},
			outboxDidFail: (error) => {
				if (this.connected) this.#errorObservable.notify(error);
			},
		};

		this.#session.delegate = {
			sessionWillOpen: async (signal) => {
				try {
					// TODO: There could be method on schema to return its keys
					await this.connector.open(signal, Object.keys(this.#replica.schema.properties));
				} catch (error) {
					if (!signal.aborted) {
						this.#errorObservable.notify(error);
						this.#session.drop();
					}
				}
			},
			sessionDidConnect: () => {
				this.#outbox.push(this.#replica.encode().data);

				unsubscribeFromReplicaChanges = this.#replica.onChange((changes) => this.#outbox.push(changes));
			},
			sessionDidClose: () => {
				unsubscribeFromReplicaChanges?.();
				this.#outbox.clear();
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
				if (this.connected) this.#outbox.push(this.#replica.encode().data);
			},
			connectorDidFail: (error) => this.#errorObservable.notify(error),
			connectorDidClose: () => this.#session.drop(),
		};
	}

	/** Current connection state, which `onStateChange` reports as it changes. */
	public get state(): SessionState {
		return this.#session.state;
	}

	/** Whether the engine waits for its first `connect()`, so nothing loads or saves yet. */
	public get idle(): boolean {
		return this.#session.idle;
	}

	/** Whether the connector is opening and loading the initial state. */
	public get connecting(): boolean {
		return this.#session.connecting;
	}

	/** Whether the initial state is merged and the engine pushes every change. */
	public get connected(): boolean {
		return this.#session.connected;
	}

	/** Whether the last attempt failed or the connector gave up, and nothing syncs until `retry()` or `reconnect()`. */
	public get disconnected(): boolean {
		return this.#session.disconnected;
	}

	/** Whether `dispose()` stopped the engine for good. */
	public get disposed(): boolean {
		return this.#session.disposed;
	}

	/** Opens the first connection of an idle engine, and does nothing in any other state. */
	public connect(): void {
		this.#session.connect();
	}

	/**
	 * Opens a new connection for a disconnected engine, and does nothing in any other state.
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
	 * Replaces a connected or disconnected engine's connection with a new one, which merges the initial state and pushes
	 * the full state.
	 *
	 * Does nothing while the engine is idle, connecting or disposed.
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
	 * Stops the engine for good, closing any connection, so it can't connect again.
	 *
	 * @example
	 * sync.connect();
	 *
	 * try {
	 * 	await sync.ready({ signal: AbortSignal.timeout(5_000) });
	 * 	render(store.query((state) => state.todos));
	 * } finally {
	 * 	sync.dispose();
	 * }
	 */
	public dispose(): void {
		this.#session.dispose();
	}

	/**
	 * Resolves once the engine is connected and has merged its initial state, waiting while it's idle or connecting.
	 *
	 * @throws {Error} When the engine is or becomes disconnected. The error behind it, if any, goes to `onError`.
	 * @throws {DOMException} When the engine is or becomes disposed, with the name `AbortError`.
	 * @throws When `signal` aborts, with its reason. Aborting stops only the wait, not the engine.
	 *
	 * @example
	 * remote.connect();
	 * await remote.ready({ signal: AbortSignal.timeout(5_000) });
	 *
	 * @example
	 * sync.connect(); // the first time
	 * sync.retry(); // after a failure
	 * await sync.ready();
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
	 * Resolves once every change made before the call has been delivered, resending roots from a failed batch.
	 *
	 * It doesn't wait for later changes, so stop making them before the last `flush()` when you shut down.
	 *
	 * @throws {SyncEngineNotConnectedError} When the engine isn't connected, or loses its connection before the changes
	 * are delivered and isn't connected again by then.
	 * @throws When the batch with these changes fails, with the connector's error, which `onError` also gets while the
	 * engine is connected.
	 *
	 * @example
	 * store.merge(entries);
	 * await sync.flush();
	 */
	public async flush(): Promise<void> {
		if (!this.connected) throw new SyncEngineNotConnectedError();

		await this.#outbox.flush();

		if (!this.connected) throw new SyncEngineNotConnectedError();
	}

	/**
	 * Calls `listener` with every state the engine moves to, but not with the current one.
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
	 * Calls `listener` with errors from opening, sending and merging, and with failures the connector reports.
	 *
	 * Errors are dropped while no listener is subscribed, so subscribe before `connect()`.
	 *
	 * Don't call `flush()` or change the replica right in `listener`. Both send a failed batch again at once, which can
	 * repeat for as long as sending fails.
	 */
	public onError(listener: (error: unknown) => void): Unsubscribe {
		return this.#errorObservable.subscribe(listener);
	}

	/** Merges the received entries the schema declares in one change. */
	#merge(entries: Entries): void {
		const known: Record<string, unknown> = {};

		for (const name of Object.keys(this.#replica.schema.properties)) {
			if (Object.hasOwn(entries, name)) known[name] = entries[name];
		}

		if (Object.keys(known).length > 0) this.#replica.merge(known);
	}
}
