import type { Delegatable } from "@goodstate/observable";

import { IndexDbUninitializedError } from "./errors/index-db-uninitialized-error";
import { IndexDbTransaction } from "./index-db-transaction";

/** Receiver of the changes other connections make to an {@link IndexDb}'s database. */
export interface IndexDbDelegate {
	/** Reports that another connection upgraded the database, after this one closed it. */
	indexDbDidChangeVersion(): void;
	/** Reports that another connection deleted the database, after this one closed it. */
	indexDbDidDelete(): void;
}

/** Promise-based wrapper around one IndexedDB database. */
export class IndexDb implements Delegatable<IndexDbDelegate> {
	private name: string;
	private indexDbDatabase?: IDBDatabase;
	public delegate?: IndexDbDelegate;

	constructor(name = "goodstate-default") {
		this.name = name;
	}

	/** Stores each entry under its name in one transaction. */
	public async set(entries: Readonly<Record<string, unknown>>): Promise<void> {
		IndexDb.assertIndexDB(this.indexDbDatabase);

		const names = Object.keys(entries);

		if (names.length) {
			const transaction = this.transaction(names, "readwrite");

			for (const name in entries) {
				const entry = entries[name];

				transaction.put(name, name, entry);
			}

			await transaction.completion;
		}
	}

	/** Reads the entry stored under each name in one transaction, leaving out names with nothing stored. */
	public async get(names: readonly string[]): Promise<Record<string, unknown>> {
		IndexDb.assertIndexDB(this.indexDbDatabase);

		if (names.length) {
			const transaction = this.transaction(names, "readonly");
			const values = await Promise.all(names.map((name) => transaction.get(name, name)));

			const entries: Record<string, unknown> = {};

			for (const [index, name] of names.entries()) {
				const value = values[index];

				if (value !== undefined) entries[name] = value;
			}

			return entries;
		}

		return {};
	}

	public close(): void {
		this.indexDbDatabase?.close();
		this.indexDbDatabase = undefined;
	}

	/** Starts a transaction over the named stores of the open database. */
	private transaction(storeNames: readonly string[], mode: IDBTransactionMode): IndexDbTransaction {
		IndexDb.assertIndexDB(this.indexDbDatabase);

		return new IndexDbTransaction(this.indexDbDatabase, storeNames, mode);
	}

	/** Throws {@link IndexDbUninitializedError} unless `database` is set, as it is only between `init` and `close`. */
	private static assertIndexDB(database: unknown): asserts database is IDBDatabase {
		if (!(database instanceof IDBDatabase)) throw new IndexDbUninitializedError();
	}

	/** Opens the database with an object store for every name, adding missing stores through a version upgrade. */
	public async init(typeNames: readonly string[]): Promise<void> {
		let indexDbDatabase = await this.open(typeNames);

		while (typeNames.some((typeName) => !indexDbDatabase.objectStoreNames.contains(typeName))) {
			indexDbDatabase.close();
			indexDbDatabase = await this.open(typeNames, indexDbDatabase.version + 1);
		}

		indexDbDatabase.onversionchange = (event) => {
			this.close();

			if (event.newVersion === null) this.delegate?.indexDbDidDelete();
			else this.delegate?.indexDbDidChangeVersion();
		};

		this.indexDbDatabase = indexDbDatabase;
	}

	/** Opens the database at `version`, or at its current one, creating the missing stores in an upgrade. */
	private open(typeNames: readonly string[], version?: number): Promise<IDBDatabase> {
		const openRequest = indexedDB.open(this.name, version);

		return new Promise<IDBDatabase>((resolve, reject) => {
			openRequest.onsuccess = () => resolve(openRequest.result);
			openRequest.onupgradeneeded = () => {
				const transaction = openRequest.transaction;

				for (const typeName of typeNames) {
					if (!transaction?.db.objectStoreNames.contains(typeName)) {
						transaction?.db.createObjectStore(typeName);
					}
				}

				if (transaction) {
					transaction.oncomplete = () => resolve(openRequest.result);
					transaction.onerror = () => reject(openRequest.error);
				}
			};

			openRequest.onerror = () => reject(openRequest.error);
		});
	}
}
