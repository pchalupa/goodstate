import { FifoQueue } from "./fifo-queue";

/**
 * Queue that processes one batch of values at a time, with only the newest value of every key.
 *
 * Values added while a batch runs wait and go into the next one together. The values of a failed batch wait for the
 * next one too, unless newer ones replaced them.
 *
 * @example
 * import { BatchQueue } from "@goodstate/queue/batch-queue";
 *
 * const settings = new BatchQueue<string>(async (changes) => {
 * 	const response = await fetch("/settings", { method: "PATCH", body: JSON.stringify(changes) });
 *
 * 	if (!response.ok) throw new Error(`Saving failed with status ${response.status}`);
 * });
 *
 * await Promise.all([settings.add({ theme: "dark" }), settings.add({ theme: "light" })]); // one request, with "light"
 */
export class BatchQueue<Value> {
	readonly #processBatch: (batch: Record<string, Value>) => Promise<unknown>;
	readonly #turns: FifoQueue = new FifoQueue();
	#waiting: Map<string, Value> = new Map();
	/** Run of the batch at the end of the queue, which every `add` and `flush` shares until it starts. */
	#tail?: Promise<void>;

	/**
	 * Creates an empty queue.
	 *
	 * @param processBatch Function that runs on every batch and rejects when that fails, so the queue keeps the values.
	 * It never finishes when it awaits `add` or `flush` on the same queue, because both wait for it.
	 */
	constructor(processBatch: (batch: Record<string, Value>) => Promise<unknown>) {
		this.#processBatch = processBatch;
	}

	/**
	 * Adds values to the next batch, replacing waiting ones with the same key, and resolves once that batch is done.
	 *
	 * @throws When that batch fails, with its error.
	 */
	public add(values: Record<string, Value>): Promise<void> {
		for (const key in values) {
			const value = values[key];

			this.#waiting.set(key, value);
		}

		return this.flush();
	}

	/**
	 * Resolves once all values added before it are done, processing those of a failed batch again.
	 *
	 * @throws When the batch with these values fails, with its error.
	 */
	public flush(): Promise<void> {
		this.#tail ??= this.#turns.add(async () => {
			const batch = this.#waiting;

			this.#tail = undefined;
			this.#waiting = new Map();

			if (batch.size > 0) {
				try {
					await this.#processBatch(Object.fromEntries(batch));
				} catch (error) {
					this.#waiting = new Map([...batch, ...this.#waiting]);

					throw error;
				}
			}
		});

		return this.#tail;
	}
}
