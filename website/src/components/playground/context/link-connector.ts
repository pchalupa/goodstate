import { Observable } from "@goodstate/observable/observable";
import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";
import type { Replica } from "@goodstate/sync-engine/replica";

import { LinkCutError } from "./errors/link-cut-error";

/** Direction of a batch on the link, seen from the replica. */
export type LinkDirection = "sent" | "received";

/** Connector from a replica to a relay replica on the same page, over a link that can be cut and restored. */
export class LinkConnector implements Connector {
	public delegate?: ConnectorDelegate;
	public readonly trafficObservable = new Observable<[direction: LinkDirection, entries: Entries]>();

	readonly #relay: Replica;
	/** Delay before each batch crosses the link, in milliseconds. */
	readonly #latency = 300;
	#controller = new AbortController();
	/** Set while a sent batch merges into the relay, so that change isn't received back. */
	#sending = false;

	constructor(relay: Replica) {
		this.#relay = relay;
	}

	public async open(_signal: AbortSignal, roots: readonly string[]): Promise<void> {
		this.#controller = new AbortController();

		const { signal } = this.#controller;

		await this.#wait();

		signal.throwIfAborted();
		signal.addEventListener(
			"abort",
			this.#relay.onChange(async (changedRoots) => {
				if (!this.#sending) {
					const snapshot = this.#relay.encode(changedRoots).data;

					await this.#wait();

					if (!signal.aborted) {
						this.delegate?.connectorDidReceive(snapshot);
						this.trafficObservable.notify("received", snapshot);
					}
				}
			}),
		);

		const { data } = this.#relay.encode(roots);

		this.delegate?.connectorDidReceive(data);
		this.trafficObservable.notify("received", data);
	}

	public async send(entries: Entries): Promise<void> {
		const { signal } = this.#controller;

		await this.#wait();

		signal.throwIfAborted();

		this.#sending = true;

		try {
			this.#relay.merge(entries);
		} finally {
			this.#sending = false;
		}

		this.trafficObservable.notify("sent", entries);
	}

	public close(): void {
		this.#controller.abort();
	}

	/** Drops the connection as if the link went down, so the engine has to retry to use the link again. */
	public cutLink(): void {
		this.#controller.abort(new LinkCutError());
		this.delegate?.connectorDidClose();
	}

	/** Waits out the link latency. */
	#wait(): Promise<void> {
		return new Promise((resolve) => setTimeout(resolve, this.#latency));
	}
}
