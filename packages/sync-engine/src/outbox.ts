import type { Delegatable } from "@goodstate/observable";
import { BatchQueue } from "@goodstate/queue/batch-queue";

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

	readonly #queue: BatchQueue<unknown> = new BatchQueue(async (entries) => {
		try {
			await this.delegate?.outboxWillSend(entries);
		} catch (error) {
			this.delegate?.outboxDidFail(error);

			throw error;
		}
	});

	/** Queues entries for the next batch, replacing pending ones for the same roots. */
	public push(entries: Entries): void {
		this.#queue.add(entries).catch(() => undefined);
	}

	/** Sends pending roots as the next batch, and keeps them pending when that fails. */
	public flush(): Promise<void> {
		return this.#queue.flush();
	}
}
