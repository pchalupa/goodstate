/**
 * Queue that runs async work one piece at a time, first in, first out.
 *
 * @example
 * import { FifoQueue } from "@goodstate/queue/fifo-queue";
 *
 * const requests = new FifoQueue();
 * const save = (note: string) => requests.add(() => fetch("/note", { method: "PUT", body: note }));
 *
 * await Promise.all([save("Buy milk"), save("Buy milk and bread")]); // the second request waits for the first
 */
export class FifoQueue {
	/** Resolves once the last work has finished or failed, so a failure doesn't stop the queue. */
	#tail: Promise<unknown> = Promise.resolve();

	/**
	 * Runs `work` once all work added before it has finished or failed, and returns its result.
	 *
	 * Work that awaits `add` on its own queue never finishes, because both wait for each other.
	 *
	 * @throws When `work` fails, with its error.
	 */
	public async add<Result>(work: () => Promise<Result>): Promise<Result> {
		const turn = this.#tail.then(work);

		this.#tail = turn.catch(() => undefined);

		return turn;
	}
}
