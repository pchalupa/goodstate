import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IndexDb, type IndexDbDelegate } from "./index-db";

describe("IndexDb", () => {
	const entry = { key: "language", data: "cs", metadata: { kind: "register" } };

	beforeEach(() => {
		globalThis.indexedDB = new IDBFactory();
	});

	afterEach(() => vi.restoreAllMocks());

	it("requires initialization before reading or writing", async () => {
		const indexDb = new IndexDb();

		await expect(indexDb.get("language")).rejects.toThrow("Index DB is not initialized.");
		await expect(indexDb.set({ language: entry })).rejects.toThrow("Index DB is not initialized.");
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
		await expect(indexDb.get("language")).rejects.toThrow("Index DB is not initialized.");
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
		await expect(indexDb.get("language")).rejects.toThrow("Index DB is not initialized.");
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
			expect(await indexDb.get("language")).toBeUndefined();
		});
	});

	it("creates a store for every key in the schema", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["users", "posts"]);

		expect(await indexDb.getAll("users")).toStrictEqual([]);
		expect(await indexDb.getAll("posts")).toStrictEqual([]);
	});

	it("rejects an unfinished write when a newer write to the same name starts", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);

		const abort = vi.spyOn(IDBTransaction.prototype, "abort");
		const first = indexDb.set({ language: entry });
		const second = indexDb.set({ language: { ...entry, data: "en" } });

		await expect(first).rejects.toMatchObject({ name: "AbortError" });
		await expect(second).resolves.toBeUndefined();
		expect(abort).toHaveBeenCalledOnce();
		expect(await indexDb.get("language")).toStrictEqual({ ...entry, data: "en" });
	});

	it("keeps an unfinished write that a newer write replaces only in part", async () => {
		const indexDb = new IndexDb();
		const theme = { ...entry, key: "theme", data: "dark" };

		await indexDb.init(["language", "theme"]);

		const first = indexDb.set({ language: entry, theme });
		const second = indexDb.set({ language: { ...entry, data: "en" } });

		await expect(first).resolves.toBeUndefined();
		await expect(second).resolves.toBeUndefined();
		expect(await indexDb.get("language")).toStrictEqual({ ...entry, data: "en" });
		expect(await indexDb.get("theme")).toStrictEqual(theme);
	});

	it("stores every entry of a batch in one transaction", async () => {
		const indexDb = new IndexDb();
		const theme = { ...entry, key: "theme", data: "dark" };

		await indexDb.init(["language", "theme"]);

		const transaction = vi.spyOn(IDBDatabase.prototype, "transaction");

		await indexDb.set({ language: entry, theme });

		expect(transaction).toHaveBeenCalledExactlyOnceWith(["language", "theme"], "readwrite");
		expect(await indexDb.get("language")).toStrictEqual(entry);
		expect(await indexDb.get("theme")).toStrictEqual(theme);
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

		expect(await indexDb.get("language")).toStrictEqual(entry);
		expect(await indexDb.getAll("posts")).toStrictEqual([]);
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
		expect(await indexDb.getAll("posts")).toStrictEqual([]);
	});

	it("stores, reads back and overwrites an entry under its name", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);

		await indexDb.set({ language: entry });
		const stored = await indexDb.get("language");

		expect(stored).toStrictEqual(entry);

		await indexDb.set({ language: { ...entry, data: "en" } });

		expect(await indexDb.getAll("language")).toStrictEqual([{ ...entry, data: "en" }]);
	});

	it("requires initialization again after closing and keeps what was stored", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);
		await indexDb.set({ language: entry });
		indexDb.close();

		await expect(indexDb.get("language")).rejects.toThrow("Index DB is not initialized.");

		await indexDb.init(["language"]);

		expect(await indexDb.get("language")).toStrictEqual(entry);
	});

	it("finishes a write that started before closing", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);

		const write = indexDb.set({ language: entry });

		indexDb.close();
		await write;
		await indexDb.init(["language"]);

		expect(await indexDb.get("language")).toStrictEqual(entry);
	});

	it("reads the entry stored under each name in one transaction and leaves out missing ones", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language", "theme"]);
		await indexDb.set({ language: entry });

		const transaction = vi.spyOn(IDBDatabase.prototype, "transaction");

		expect(await indexDb.getEntries(["language", "theme"])).toStrictEqual({ language: entry });
		expect(transaction).toHaveBeenCalledExactlyOnceWith(["language", "theme"], "readonly");
	});

	it("reads nothing for no names", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language"]);

		const transaction = vi.spyOn(IDBDatabase.prototype, "transaction");

		expect(await indexDb.getEntries([])).toStrictEqual({});
		expect(transaction).not.toHaveBeenCalled();
	});

	it("requires initialization before reading entries", async () => {
		await expect(new IndexDb().getEntries(["language"])).rejects.toThrow("Index DB is not initialized.");
	});

	it("deletes the entry stored under a key and keeps the others", async () => {
		const indexDb = new IndexDb();

		await indexDb.init(["language", "theme"]);
		await indexDb.set({ language: entry });
		await indexDb.set({ theme: { ...entry, key: "theme", data: "dark" } });

		await indexDb.delete("language", "language");

		expect(await indexDb.get("language")).toBeUndefined();
		expect(await indexDb.get("theme")).toStrictEqual({ ...entry, key: "theme", data: "dark" });
	});
});
