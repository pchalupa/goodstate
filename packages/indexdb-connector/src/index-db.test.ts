import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IndexDbUninitializedError } from "./errors/index-db-uninitialized-error";
import { IndexDb, type IndexDbDelegate } from "./index-db";
import { IndexDbTransaction } from "./index-db-transaction";

describe("IndexDb", () => {
	const entry = { key: "language", data: "cs", metadata: { kind: "register" } };

	beforeEach(() => {
		globalThis.indexedDB = new IDBFactory();
	});

	afterEach(() => vi.restoreAllMocks());

	it("requires initialization before reading or writing", async () => {
		const indexDb = new IndexDb();

		await expect(indexDb.get(["language"])).rejects.toThrow(IndexDbUninitializedError);
		await expect(indexDb.set({ language: entry })).rejects.toThrow(IndexDbUninitializedError);
	});

	it("exposes the transaction completion promise publicly", async () => {
		const request = indexedDB.open("transaction", 1);
		const database = await new Promise<IDBDatabase>((resolve, reject) => {
			request.onupgradeneeded = () => request.result.createObjectStore("language");
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
		const transaction = new IndexDbTransaction(database, ["language"], "readonly");
		const completion: Promise<void> = transaction.completion;

		expect("done" in transaction).toBe(false);
		await completion;

		database.close();
	});

	const delegateMock = () => ({
		indexDbDidChangeVersion: vi.fn<IndexDbDelegate["indexDbDidChangeVersion"]>(),
		indexDbDidDelete: vi.fn<IndexDbDelegate["indexDbDidDelete"]>(),
	});

	it("tells its delegate when the database version changes", async () => {
		const indexDb = new IndexDb("shared");
		const newer = new IndexDb("shared");
		const delegate = delegateMock();

		indexDb.delegate = delegate;

		await indexDb.init(["language"]);
		await newer.init(["language", "posts"]);

		newer.close();

		expect(delegate.indexDbDidChangeVersion).toHaveBeenCalledExactlyOnceWith();
		expect(delegate.indexDbDidDelete).not.toHaveBeenCalled();
		await expect(indexDb.get(["language"])).rejects.toThrow(IndexDbUninitializedError);
	});

	it("tells its delegate when the database is deleted", async () => {
		const indexDb = new IndexDb("shared");
		const delegate = delegateMock();

		indexDb.delegate = delegate;

		await indexDb.init(["language"]);
		await new Promise((resolve, reject) => {
			const request = indexedDB.deleteDatabase("shared");

			request.onsuccess = resolve;
			request.onerror = reject;
		});

		expect(delegate.indexDbDidDelete).toHaveBeenCalledExactlyOnceWith();
		expect(delegate.indexDbDidChangeVersion).not.toHaveBeenCalled();
		await expect(indexDb.get(["language"])).rejects.toThrow(IndexDbUninitializedError);
	});

	it("opens at the version another connection is upgrading to", async () => {
		const indexDb = new IndexDb("shared");
		const newer = new IndexDb("shared");

		await indexDb.init(["language"]);

		indexDb.delegate = {
			indexDbDidChangeVersion: () => void indexDb.init(["language"]),
			indexDbDidDelete: vi.fn(),
		};

		await newer.init(["language", "posts"]);
		newer.close();

		await vi.waitFor(async () => {
			expect(await indexDb.get(["language"])).toStrictEqual({});
		});
	});

	it("creates a store for every key in the schema", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["users", "posts"]);

		expect(await indexDb.get(["users", "posts"])).toStrictEqual({});
	});

	it("stores the newer of two writes to the same name", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);

		const first = indexDb.set({ language: entry });
		const second = indexDb.set({ language: { ...entry, data: "en" } });

		await expect(first).resolves.toBeUndefined();
		await expect(second).resolves.toBeUndefined();
		expect(await indexDb.get(["language"])).toStrictEqual({ language: { ...entry, data: "en" } });
	});

	it("keeps the entries of an earlier write that a newer write leaves out", async () => {
		const indexDb = new IndexDb();
		const theme = { ...entry, key: "theme", data: "dark" };

		await indexDb.init(["language", "theme"]);

		const first = indexDb.set({ language: entry, theme });
		const second = indexDb.set({ language: { ...entry, data: "en" } });

		await expect(first).resolves.toBeUndefined();
		await expect(second).resolves.toBeUndefined();
		expect(await indexDb.get(["language", "theme"])).toStrictEqual({ language: { ...entry, data: "en" }, theme });
	});

	it("stores every entry of a batch in one transaction", async () => {
		const indexDb = new IndexDb();
		const theme = { ...entry, key: "theme", data: "dark" };

		await indexDb.init(["language", "theme"]);

		const transaction = vi.spyOn(IDBDatabase.prototype, "transaction");

		await indexDb.set({ language: entry, theme });

		expect(transaction).toHaveBeenCalledExactlyOnceWith(["language", "theme"], "readwrite");
		expect(await indexDb.get(["language", "theme"])).toStrictEqual({ language: entry, theme });
	});

	it("writes nothing from a batch with an entry it can't store", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language", "theme"]);

		await expect(indexDb.set({ language: entry, theme: () => undefined })).rejects.toMatchObject({
			name: "DataCloneError",
		});
		expect(await indexDb.get(["language", "theme"])).toStrictEqual({});
	});

	it("writes nothing for an empty batch", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);

		const transaction = vi.spyOn(IDBDatabase.prototype, "transaction");

		await indexDb.set({});

		expect(transaction).not.toHaveBeenCalled();
	});

	it("adds a missing store to an existing database via a version upgrade", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);
		await indexDb.set({ language: entry });
		await indexDb.init(["language", "posts"]);

		expect(await indexDb.get(["language", "posts"])).toStrictEqual({ language: entry });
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

	it("stores, reads back and overwrites an entry under its name", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);

		await indexDb.set({ language: entry });
		expect(await indexDb.get(["language"])).toStrictEqual({ language: entry });

		await indexDb.set({ language: { ...entry, data: "en" } });

		expect(await indexDb.get(["language"])).toStrictEqual({ language: { ...entry, data: "en" } });
	});

	it("requires initialization again after closing and keeps what was stored", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);
		await indexDb.set({ language: entry });
		indexDb.close();

		await expect(indexDb.get(["language"])).rejects.toThrow(IndexDbUninitializedError);

		await indexDb.init(["language"]);

		expect(await indexDb.get(["language"])).toStrictEqual({ language: entry });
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
