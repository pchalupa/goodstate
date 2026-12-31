/**
 * Queue that holds items until flushed, then notifies about them in one call with repeats dropped.
 *
 * Items are compared the way a `Set` compares them, so two objects with the same content are two items. The queue never
 * flushes on its own, and an item stays in it until the next flush. A flush with no items doesn't notify. Items leave
 * the queue before the notification, so a receiver that throws doesn't get them again, and an item enqueued during a
 * flush waits for the next one.
 *
 * @example
 * import { NotificationQueue } from "@goodstate/observable/notification-queue";
 * import { Observable } from "@goodstate/observable/observable";
 *
 * const changeObservable = new Observable<[fields: readonly string[]]>();
 * const changeQueue = new NotificationQueue<string>((fields) => changeObservable.notify(fields));
 *
 * changeObservable.subscribe((fields) => console.log(fields));
 * changeQueue.enqueue("title");
 * changeQueue.enqueue("done");
 * changeQueue.enqueue("title");
 * changeQueue.flush(); // logs ["title", "done"]
 */
export class NotificationQueue<Item> {
	#items = new Set<Item>();
	#notify: (items: readonly Item[]) => void;

	/**
	 * Creates an empty queue.
	 *
	 * @param notify Receives the items of each flush that has any.
	 */
	constructor(notify: (items: readonly Item[]) => void) {
		this.#notify = notify;
	}

	/** Adds `item` to the next flush, unless it's already waiting. */
	public enqueue(item: Item): void {
		this.#items.add(item);
	}

	/** Notifies about the items enqueued since the last flush, in the order they were first enqueued. */
	public flush(): void {
		if (this.#items.size > 0) {
			const items = Array.from(this.#items);

			this.#items.clear();
			this.#notify(items);
		}
	}
}
