import { Observable, type Unsubscribe } from "@goodstate/observable/observable";

import type { Entries, Connector } from "./connector";
import type { Replica } from "./replica";
import { Session, type SessionState } from "./session";

/**
 * Keeps a replica in sync with storage, another tab or a remote peer through a `Connector`.
 *
 * @example
 * const remote = new SyncEngine(store, new SseConnector(new URL("/sync", location.origin)));
 *
 * remote.onError((error) => console.error(error));
 * addEventListener("online", () => remote.reconnect());
 * remote.connect();
 */
export class SyncEngine<Wire extends Connector = Connector> {
	/** The connector this engine drives, typed as the one passed to the constructor. */
	public readonly connector: Wire;
	private session: Session = new Session();
	private errors: Observable<[unknown]> = new Observable();
	private replica: Replica;

	constructor(replica: Replica, connector: Wire) {
		this.replica = replica;
		this.connector = connector;

		let unsubscribeFromReplicaChanges: Unsubscribe;

		this.session.delegate = {
			sessionOpen: async (_session, signal) => {
				try {
					// TODO: There could be method on schema to return its keys
					await this.connector.open(signal, Object.keys(this.replica.schema.properties));
				} catch (error) {
					if (!signal.aborted) {
						this.errors.notify(error);
						this.session.drop();
					}
				}
			},
			sessionDidConnect: () => {
				void this.send(this.replica.encode().data);

				unsubscribeFromReplicaChanges = this.replica.onChange((changes) => void this.send(changes));
			},
			sessionClose: () => {
				unsubscribeFromReplicaChanges?.();
				this.connector.close();
			},
		};

		this.connector.delegate = {
			connectorDidReceive: (entries) => {
				if (this.connecting || this.connected) {
					try {
						this.merge(entries);
					} catch (error) {
						this.errors.notify(error);
					}
				}
			},
			connectorDidReconnect: () => {
				if (this.connected) void this.send(this.replica.encode().data);
			},
			connectorDidFail: (error) => this.errors.notify(error),
			connectorDidClose: () => this.session.drop(),
		};
	}

	public get state(): SessionState {
		return this.session.state;
	}

	public get idle(): boolean {
		return this.session.idle;
	}

	public get connecting(): boolean {
		return this.session.connecting;
	}

	public get connected(): boolean {
		return this.session.connected;
	}

	public get disconnected(): boolean {
		return this.session.disconnected;
	}

	public get disposed(): boolean {
		return this.session.disposed;
	}

	public connect(): void {
		this.session.connect();
	}

	public retry(): void {
		this.session.retry();
	}

	/**
	 * Replaces a connected or disconnected engine's connection with a new one, which merges the initial state and pushes
	 * the full state. Does nothing while the engine is idle, connecting or disposed.
	 *
	 * @example
	 * addEventListener("online", () => remote.reconnect());
	 */
	public reconnect(): void {
		if (this.connected) {
			this.session.reopen();
		} else {
			this.session.retry();
		}
	}

	public dispose(): void {
		this.session.dispose();
	}

	/**
	 * Resolves once the engine is connected and has merged its initial state.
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
			this.session.changes.subscribe(settle, { signal: abortSignal });
			settle(this.session.state);
		});
	}

	/**
	 * @example
	 * remote.onStateChange((state) => {
	 * 	if (state === "disconnected") setTimeout(() => remote.retry(), 5_000);
	 * });
	 */
	public onStateChange(listener: (state: SessionState) => void): Unsubscribe {
		return this.session.changes.subscribe(listener);
	}

	public onError(listener: (error: unknown) => void): Unsubscribe {
		return this.errors.subscribe(listener);
	}

	/** Merges the received entries the schema declares in one change. */
	private merge(entries: Entries): void {
		const known: Record<string, unknown> = {};

		for (const name of Object.keys(this.replica.schema.properties)) {
			if (Object.hasOwn(entries, name)) known[name] = entries[name];
		}

		if (Object.keys(known).length > 0) this.replica.merge(known);
	}

	/** Sends one batch, reading lazily encoded entries first, and reports a rejected send. */
	private async send(entries: Entries): Promise<void> {
		try {
			await this.connector.send({ ...entries });
		} catch (error) {
			this.errors.notify(error);
		}
	}
}
