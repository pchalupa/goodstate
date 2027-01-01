/**
 * Runs async tasks one at a time in submission order.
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
	/** A rejected task must not block later tasks. */
	#tail: Promise<unknown> = Promise.resolve();

	/**
	 * Waits for earlier tasks, including failed ones, then returns this task's result.
	 *
	 * Never await another `add` on the same queue inside a task. It would wait for itself.
	 *
	 * @throws The task's error if it fails.
	 */
	public async add<Result>(task: () => Promise<Result>): Promise<Result> {
		const turn = this.#tail.then(task);

		this.#tail = turn.catch(() => undefined);

		return turn;
	}
}
