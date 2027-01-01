import { FifoQueue } from "./fifo-queue";

/**
 * Processes one batch at a time, keeping the latest value per key.
 *
 * New arrivals and failed writes wait for the next batch. Newer values replace failed ones.
 *
 * @example
 * import { BatchQueue } from "@goodstate/queue/batch-queue";
 *
 * const settings = new BatchQueue<string>(async (changes) => console.log(changes));
 * await Promise.all([settings.add({ theme: "dark" }), settings.add({ theme: "light" })]);
 * // Logs { theme: "light" } once.
 */
export class BatchQueue<Value> {
	readonly #processBatch: (batch: Record<string, Value>) => Promise<unknown>;
	readonly #turns: FifoQueue = new FifoQueue();
	#waiting: Map<string, Value> = new Map();
	/** Calls share the next batch's promise until processing starts. */
	#tail?: Promise<void>;

	/**
	 * Starts with no pending writes.
	 *
	 * @param processBatch Never await this queue's `add` or `flush` inside the callback. Both wait for it.
	 */
	constructor(processBatch: (batch: Record<string, Value>) => Promise<unknown>) {
		this.#processBatch = processBatch;
	}

	/**
	 * Replaces pending values by key and waits for their batch.
	 *
	 * @throws The batch error if processing fails.
	 */
	public add(values: Record<string, Value>): Promise<void> {
		for (const key in values) {
			const value = values[key];

			this.#waiting.set(key, value);
		}

		return this.flush();
	}

	/**
	 * Waits for earlier additions and retries pending values from failed batches.
	 *
	 * @throws The batch error if processing fails.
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
