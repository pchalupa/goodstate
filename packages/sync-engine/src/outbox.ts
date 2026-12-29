import type { Delegatable } from "@goodstate/observable";

import type { Entries } from "./connector";

/** Receiver of an {@link Outbox}'s batches, which delivers them. */
export interface OutboxDelegate {
	/** Delivers one batch, and the outbox sends nothing else until the returned promise settles. */
	outboxWillSend(entries: Entries): Promise<void>;
	/** Reports a failed batch, whose roots stay pending for the next push or flush. */
	outboxDidFail(error: unknown): void;
}

/** Queue of undelivered roots, sent one batch at a time. */
export class Outbox implements Delegatable<OutboxDelegate> {
	public delegate?: OutboxDelegate;

	readonly #pending: Map<string, unknown> = new Map();
	#draining?: Promise<void>;

	/** Queues entries, replacing pending ones for the same roots, and starts sending. */
	public push(entries: Entries): void {
		for (const name in entries) {
			const entry = entries[name];

			this.#pending.set(name, entry);
		}

		void this.flush();
	}

	/** Starts sending pending roots from the next microtask and resolves once none are left. */
	public flush(): Promise<void> {
		if (!this.#draining) {
			// TODO: Consider refactoring to replace promise.resolve calling another promise.
			this.#draining = Promise.resolve().then(() => this.#drain());
			this.#draining.catch(() => undefined);
		}

		return this.#draining;
	}

	/** Drops pending roots. */
	public clear(): void {
		this.#pending.clear();
	}

	/** Sends pending roots one batch at a time, and keeps a failed batch for the next push or flush. */
	async #drain(): Promise<void> {
		try {
			while (this.#pending.size) {
				const batch = Object.fromEntries(this.#pending);

				this.#pending.clear();

				try {
					await this.delegate?.outboxWillSend(batch);
				} catch (error) {
					const hasPendingItems = this.#pending.size > 0;

					this.delegate?.outboxDidFail(error);

					for (const key in batch) {
						const entry = batch[key];

						if (!this.#pending.has(key)) this.#pending.set(key, entry);
					}

					if (!hasPendingItems) throw error;
				}
			}
		} finally {
			this.#draining = undefined;
		}
	}
}
