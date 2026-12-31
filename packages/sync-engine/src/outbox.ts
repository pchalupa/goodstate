import type { Delegatable } from "@goodstate/observable";
import { BatchQueue } from "@goodstate/queue/batch-queue";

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

	readonly #queue: BatchQueue<true> = new BatchQueue(async (batch) => {
		try {
			await this.delegate?.outboxWillSend(Object.keys(batch));
		} catch (error) {
			this.delegate?.outboxDidFail(error);

			throw error;
		}
	});

	/** Queues the named roots for the next batch, each of them once. */
	public push(roots: readonly string[]): void {
		this.#queue.add(Object.fromEntries(roots.map((root) => [root, true]))).catch(() => undefined);
	}

	/** Sends pending roots as the next batch, and keeps them pending when that fails. */
	public flush(): Promise<void> {
		return this.#queue.flush();
	}
}
