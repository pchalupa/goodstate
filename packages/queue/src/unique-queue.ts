/**
 * Keeps each item once using `Set` equality until you call `flush()`.
 *
 * @example
 * import { UniqueQueue } from "@goodstate/queue/unique-queue";
 *
 * const queue = new UniqueQueue<string>();
 * queue.add("title");
 * queue.add("done");
 * queue.add("title");
 *
 * queue.flush(); // ["title", "done"]
 * queue.flush(); // []
 */
export class UniqueQueue<Item> {
	readonly #items: Set<Item> = new Set();

	/** Ignores duplicates already waiting. */
	public add(item: Item): void {
		this.#items.add(item);
	}

	/** Returns items in insertion order and clears the queue. */
	public flush(): readonly Item[] {
		const items = Array.from(this.#items);

		this.#items.clear();

		return items;
	}
}
