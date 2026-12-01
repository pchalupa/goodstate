import { Observable, type Unsubscribe } from "@goodstate/observable/observable";

import type { Replica } from "./replica";
import { Session, type SessionState } from "./session";

/**
 * Base class for sync engines.
 *
 * @example
 * const remote = new SseSync(store, new URL("/sync", location.origin));
 *
 * remote.onError((error) => console.error(error));
 * addEventListener("online", () => remote.retry());
 * remote.connect();
 */
export abstract class SyncEngine {
	protected readonly session: Session = new Session();
	protected readonly errors: Observable<[unknown]> = new Observable();
	protected readonly replica: Replica;

	constructor(replica: Replica) {
		this.replica = replica;

		let unsubscribeFromReplicaChanges: () => void | undefined;

		this.session.delegate = {
			sessionOpen: async (_session, signal) => {
				try {
					await this.open(signal);

					if (!signal.aborted && this.pull) {
						for (const name in this.replica.schema.properties) {
							const value = await this.pull(name);

							if (signal.aborted) break;

							if (value !== undefined) this.replica.merge(name, value);
						}
					}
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
				this.close();
			},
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

	protected abstract open(signal: AbortSignal): Promise<void>;

	protected abstract close(): void;

	protected pull?(name: string): Promise<unknown>;

	protected abstract push(name: string, entry: unknown): Promise<void>;

	/** Merges received entries. Unknown names are ignored. */
	protected receive(entries: Record<string, unknown>): void {
		for (const name in this.replica.schema.properties) {
			if (Object.hasOwn(entries, name)) {
				this.replica.merge(name, entries[name]);
			}
		}
	}

	private async send(entries: Readonly<Record<string, unknown>>): Promise<void> {
		await Promise.all(
			Object.entries(entries).map(async ([name, entry]) => {
				try {
					await this.push(name, entry);
				} catch (error) {
					this.errors.notify(error);
				}
			}),
		);
	}
}
