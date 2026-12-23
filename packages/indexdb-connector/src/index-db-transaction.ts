/** One IndexedDB transaction whose outcome settles a single shared promise. */
export class IndexDbTransaction {
	public readonly completion: Promise<void>;

	readonly #transaction: IDBTransaction;

	constructor(database: IDBDatabase, storeNames: readonly string[], mode: IDBTransactionMode) {
		this.#transaction = database.transaction([...storeNames], mode);
		this.completion = new Promise<void>((resolve, reject) => {
			this.#transaction.oncomplete = () => resolve();
			this.#transaction.onabort = () => reject(this.#transaction.error);
		});
		this.completion.catch(() => undefined);
	}

	/** Queues a write, aborting the whole transaction when queueing it throws. */
	public put(storeName: string, key: string, value: unknown): void {
		try {
			this.#transaction.objectStore(storeName).put(value, key);
		} catch (error) {
			this.#transaction.abort();
			throw error;
		}
	}

	public async get(storeName: string, key: string): Promise<unknown> {
		const request = this.#transaction.objectStore(storeName).get(key);

		await this.completion;

		return request.result;
	}
}
