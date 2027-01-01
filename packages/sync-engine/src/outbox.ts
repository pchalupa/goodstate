import type { Delegatable } from "@goodstate/observable";
import { BatchQueue } from "@goodstate/queue/batch-queue";

export interface OutboxDelegate {
	/** The next batch waits for this promise to settle. */
	outboxWillSend(roots: readonly string[]): Promise<void>;
	/** Failed roots stay pending until the next push or flush. */
	outboxDidFail(error: unknown): void;
}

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

	public push(roots: readonly string[]): void {
		this.#queue.add(Object.fromEntries(roots.map((root) => [root, true]))).catch(() => undefined);
	}

	public flush(): Promise<void> {
		return this.#queue.flush();
	}
}
