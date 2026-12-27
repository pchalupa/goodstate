import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IndexDb } from "./index-db";

/** Reads what the object store `root` of the database `name` holds under the key `root`, without `IndexDb`. */
const readStored = (name: string, root: string) =>
	new Promise<unknown>((resolve, reject) => {
		const opening = indexedDB.open(name);

		opening.onerror = () => reject(opening.error);
		opening.onsuccess = () => {
			const reading = opening.result.transaction(root).objectStore(root).get(root);

			reading.onerror = () => reject(reading.error);
			reading.onsuccess = () => {
				opening.result.close();
				resolve(reading.result);
			};
		};
	});

describe("IndexDb", () => {
	const entry = { key: "language", data: "cs", metadata: { kind: "register" } };

	beforeEach(() => {
		globalThis.indexedDB = new IDBFactory();
	});

	afterEach(() => vi.restoreAllMocks());

	it("stores every entry of a batch in one transaction, each in its own object store under its name", async () => {
		const indexDb = new IndexDb("board");
		const theme = { ...entry, key: "theme", data: "dark" };

		await indexDb.init(["language", "theme"]);

		const transaction = vi.spyOn(IDBDatabase.prototype, "transaction");

		await indexDb.set({ language: entry, theme });

		expect(transaction).toHaveBeenCalledExactlyOnceWith(["language", "theme"], "readwrite");
		expect(await readStored("board", "language")).toStrictEqual(entry);
		expect(await readStored("board", "theme")).toStrictEqual(theme);
	});

	it("writes nothing from a batch with an entry it can't store", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language", "theme"]);

		await expect(indexDb.set({ language: entry, theme: () => undefined })).rejects.toMatchObject({
			name: "DataCloneError",
		});
		expect(await indexDb.get(["language", "theme"])).toStrictEqual({});
	});

	it("rejects a write whose transaction aborts after its writes were queued", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);
		await indexDb.set({ language: entry });
		vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(function (this: IDBObjectStore, value, key) {
			return this.add(value, key);
		});

		await expect(indexDb.set({ language: { ...entry, data: "en" } })).rejects.toMatchObject({
			name: "ConstraintError",
		});
		expect(await indexDb.get(["language"])).toStrictEqual({ language: entry });
	});

	it("writes nothing for an empty batch", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);

		const transaction = vi.spyOn(IDBDatabase.prototype, "transaction");

		await indexDb.set({});

		expect(transaction).not.toHaveBeenCalled();
	});

	it("reopens an existing database once to add a missing store", async () => {
		const previous = new IndexDb();

		await previous.init(["language"]);
		await previous.init(["language", "theme"]);
		previous.close();

		const indexDb = new IndexDb();
		const open = vi.spyOn(indexedDB, "open");

		await indexDb.init(["language", "theme", "posts"]);

		expect(open).toHaveBeenCalledTimes(2);
		expect(await indexDb.get(["posts"])).toStrictEqual({});
	});

	it("finishes a write that started before closing", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);

		const write = indexDb.set({ language: entry });

		indexDb.close();
		await write;
		await indexDb.init(["language"]);

		expect(await indexDb.get(["language"])).toStrictEqual({ language: entry });
	});

	it("reads the entry stored under each name in one transaction and leaves out missing ones", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language", "theme"]);
		await indexDb.set({ language: entry });

		const transaction = vi.spyOn(IDBDatabase.prototype, "transaction");

		expect(await indexDb.get(["language", "theme"])).toStrictEqual({ language: entry });
		expect(transaction).toHaveBeenCalledExactlyOnceWith(["language", "theme"], "readonly");
	});

	it("reads nothing for no names", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);

		const transaction = vi.spyOn(IDBDatabase.prototype, "transaction");

		expect(await indexDb.get([])).toStrictEqual({});
		expect(transaction).not.toHaveBeenCalled();
	});
});
