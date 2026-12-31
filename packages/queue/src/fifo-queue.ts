/**
 * Queue that runs async tasks one at a time, first in, first out.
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
	/** Resolves once the last task has finished or failed, so a failure doesn't stop the queue. */
	#tail: Promise<unknown> = Promise.resolve();

	/**
	 * Runs `task` once all tasks added before it have finished or failed, and returns its result.
	 *
	 * A task that awaits `add` on its own queue never finishes, because both wait for each other.
	 *
	 * @throws When `task` fails, with its error.
	 */
	public async add<Result>(task: () => Promise<Result>): Promise<Result> {
		const turn = this.#tail.then(task);

		this.#tail = turn.catch(() => undefined);

		return turn;
	}
}
