import type { Delegatable } from "@goodstate/observable";

/** Receiver of an {@link Outbox}'s batches, which delivers them. */
export interface OutboxDelegate {
	/** Delivers the current state of `roots`, and the outbox sends nothing else until the returned promise settles. */
	outboxWillSend(roots: readonly string[]): Promise<void>;
	/** Reports a failed batch, whose roots stay pending for the next push or flush. */
	outboxDidFail(error: unknown): void;
}

/** Queue of undelivered roots, sent one batch at a time. */
export class Outbox implements Delegatable<OutboxDelegate> {
	public delegate?: OutboxDelegate;

	#pending: Set<string> = new Set();
	#draining?: Promise<void>;

	/** Queues the named roots, each of them once, and starts sending. */
	public push(roots: readonly string[]): void {
		for (const root of roots) this.#pending.add(root);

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
				const batch = Array.from(this.#pending);

				this.#pending.clear();

				try {
					await this.delegate?.outboxWillSend(batch);
				} catch (error) {
					const hasPendingItems = this.#pending.size > 0;

					this.delegate?.outboxDidFail(error);

					for (const root of batch) this.#pending.add(root);

					if (!hasPendingItems) throw error;
				}
			}
		} finally {
			this.#draining = undefined;
		}
	}
}
