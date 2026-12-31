/**
 * Queue that keeps each waiting item once and hands all of them over when flushed.
 *
 * It never flushes on its own, so an item stays in it until the next {@link UniqueQueue.flush}. Items are compared the
 * way a `Set` compares them, so two objects with the same content are two items.
 *
 * @example
 * import { UniqueQueue } from "@goodstate/queue/unique-queue";
 *
 * const changedFields = new UniqueQueue<string>();
 *
 * changedFields.add("title");
 * changedFields.add("done");
 * changedFields.add("title");
 *
 * changedFields.flush(); // ["title", "done"]
 * changedFields.flush(); // []
 */
export class UniqueQueue<Item> {
	readonly #items: Set<Item> = new Set();

	/** Adds `item`, unless it's already waiting. */
	public add(item: Item): void {
		this.#items.add(item);
	}

	/** Empties the queue and returns what waited, in the order the items were first added. */
	public flush(): readonly Item[] {
		const items = Array.from(this.#items);

		this.#items.clear();

		return items;
	}
}
