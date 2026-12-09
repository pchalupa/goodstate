import type { Delegatable } from "@goodstate/observable";

import type { Entries } from "./connector";

export interface OutboxDelegate {
	/** Called with each batch before it's delivered; the returned promise settles with its delivery. */
	outboxWillSend(entries: Entries): Promise<void>;
	outboxDidFail(error: unknown): void;
}

/** Holds undelivered roots and sends them one batch at a time. */
export class Outbox implements Delegatable<OutboxDelegate> {
	public delegate?: OutboxDelegate;
	private pending: Map<string, unknown> = new Map();
	private draining?: Promise<void>;

	/** Queues entries, replacing pending ones for the same roots, and starts sending. */
	public push(entries: Entries): void {
		for (const name in entries) {
			const entry = entries[name];

			this.pending.set(name, entry);
		}

		void this.flush();
	}

	/** Starts sending pending roots from the next microtask and resolves once none are left. */
	public flush(): Promise<void> {
		if (!this.draining) {
			this.draining = Promise.resolve().then(() => this.drain());
			this.draining.catch(() => undefined);
		}

		return this.draining;
	}

	/** Drops pending roots. */
	public clear(): void {
		this.pending.clear();
	}

	/** Sends pending roots one batch at a time, and keeps a failed batch for the next push or flush. */
	private async drain(): Promise<void> {
		try {
			while (this.pending.size) {
				const batch = Object.fromEntries(this.pending);

				this.pending.clear();

				try {
					await this.delegate?.outboxWillSend(batch);
				} catch (error) {
					const hasPendingItems = this.pending.size > 0;

					this.delegate?.outboxDidFail(error);

					for (const key in batch) {
						const entry = batch[key];

						if (!this.pending.has(key)) this.pending.set(key, entry);
					}

					if (!hasPendingItems) throw error;
				}
			}
		} finally {
			this.draining = undefined;
		}
	}
}
