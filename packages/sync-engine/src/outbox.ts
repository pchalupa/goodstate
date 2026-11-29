import type { Delegatable } from "@goodstate/observable";

export interface OutboxDelegate {
	outboxSend(name: string, entry: unknown): Promise<void>;
	outboxDidFail(error: unknown): void;
}

/** Entries a `SyncEngine` is sending, kept until each send settles */
export class Outbox implements Delegatable<OutboxDelegate> {
	private pending = new Set<Promise<void>>();
	public delegate?: OutboxDelegate;

	public add(name: string, entry: unknown): void {
		const sending = Promise.try(() => this.delegate?.outboxSend(name, entry));

		sending.catch(this.delegate?.outboxDidFail).finally(() => this.pending.delete(sending));

		this.pending.add(sending);
	}

	/** Waits for every pending entry, then rejects with an `AggregateError` of those that failed */
	public async drain(): Promise<void> {
		const results = await Promise.allSettled(this.pending);
		const errors: unknown[] = [];

		for (const result of results) {
			if (result.status === "rejected") errors.push(result.reason);
		}

		if (errors.length) throw new AggregateError(errors, "Failed to send entries");
	}
}
