import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { ConnectorDelegate } from "@goodstate/sync-engine/connector";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MemoryStorage } from "../tests/memory-storage";
import { DurableObjectConnector } from "./durable-object-connector";

const schema = new Schema({ tickets: array(object({ title: string() })), language: string() });

const engines: SyncEngine[] = [];

const connect = (storage: MemoryStorage) => {
	const store = new Store(schema);
	const sync = new SyncEngine(store, new DurableObjectConnector(storage));
	const onError = vi.fn<(error: unknown) => void>();

	engines.push(sync);
	sync.onError(onError);
	sync.connect();

	return { store, sync, onError };
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const addTicket = (store: Store<typeof schema>, title: string) =>
	store.mutate((draft) => {
		draft.tickets.push({ title });
	});

const setLanguage = (store: Store<typeof schema>, language: string) =>
	store.mutate((draft) => {
		draft.language = language;
	});

const encodedLanguage = (language: string): unknown => {
	const source = new Store(schema);

	setLanguage(source, language);

	return source.encode().data.language;
};

const createDelegate = () => ({
	connectorDidReceive: vi.fn<ConnectorDelegate["connectorDidReceive"]>(),
	connectorDidReconnect: vi.fn<ConnectorDelegate["connectorDidReconnect"]>(),
	connectorDidFail: vi.fn<ConnectorDelegate["connectorDidFail"]>(),
	connectorDidClose: vi.fn<ConnectorDelegate["connectorDidClose"]>(),
});

describe("DurableObjectConnector", () => {
	afterEach(() => {
		for (const engine of engines.splice(0)) engine.dispose();
	});

	describe("loading", () => {
		it("loads the stored state on connect and writes every root back", async () => {
			const storage = new MemoryStorage();

			storage.entries.set("language", encodedLanguage("cs"));

			const { store, sync } = connect(storage);

			await sync.ready();
			await settle();

			expect(store.query((state) => state.language)).toBe("cs");
			expect([...storage.entries.keys()]).toStrictEqual(expect.arrayContaining(["language", "tickets"]));
		});

		it("reads only the schema's roots", async () => {
			const storage = new MemoryStorage();
			const get = vi.spyOn(storage, "get");

			storage.entries.set("other", "kept");

			const { sync } = connect(storage);

			await sync.ready();

			expect(get).toHaveBeenCalledExactlyOnceWith(["tickets", "language"]);
			expect(storage.entries.get("other")).toBe("kept");
		});

		it("delivers nothing when the engine closes before the stored state arrives", async () => {
			const storage = new MemoryStorage();
			const abortController = new AbortController();
			const connector = new DurableObjectConnector(storage);
			const delegate = createDelegate();

			storage.entries.set("language", encodedLanguage("cs"));
			connector.delegate = delegate;
			vi.spyOn(storage, "get").mockImplementationOnce(async (keys) => {
				abortController.abort();

				return MemoryStorage.prototype.get.call(storage, keys);
			});

			await connector.open(abortController.signal, ["language"]);

			expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
		});

		it("disconnects when the stored state can't load and loads it on retry", async () => {
			const storage = new MemoryStorage();
			const error = new Error("The storage is unavailable.");

			storage.entries.set("language", encodedLanguage("cs"));
			vi.spyOn(storage, "get").mockRejectedValueOnce(error);

			const { store, sync, onError } = connect(storage);

			await expect(sync.ready()).rejects.toThrow("The sync engine disconnected");
			expect(onError).toHaveBeenCalledExactlyOnceWith(error);

			sync.retry();
			await sync.ready();

			expect(store.query((state) => state.language)).toBe("cs");
		});
	});

	describe("writing", () => {
		it("writes each changed root under its own key", async () => {
			const storage = new MemoryStorage();
			const { store, sync } = connect(storage);

			await sync.ready();
			await settle();

			const put = vi.spyOn(storage, "put");

			setLanguage(store, "cs");
			await settle();

			expect(put).toHaveBeenCalledExactlyOnceWith({ language: store.encode().data.language });
			expect(storage.entries.get("language")).toStrictEqual(store.encode().data.language);
		});

		it("writes a change made while a write is in flight", async () => {
			const storage = new MemoryStorage();
			const { store, sync } = connect(storage);

			await sync.ready();
			await settle();
			addTicket(store, "First");
			addTicket(store, "Second");
			await settle();

			expect(storage.entries.get("tickets")).toStrictEqual(store.encode().data.tickets);
		});

		it("reports a failed write and writes the next change", async () => {
			const storage = new MemoryStorage();
			const error = new Error("The storage is unavailable.");

			vi.spyOn(storage, "put").mockRejectedValueOnce(error);

			const { store, sync, onError } = connect(storage);

			await sync.ready();
			await settle();

			expect(onError).toHaveBeenCalledExactlyOnceWith(error);

			setLanguage(store, "cs");
			await settle();

			expect(storage.entries.get("language")).toStrictEqual(store.encode().data.language);
		});

		it("doesn't write an empty batch", async () => {
			const storage = new MemoryStorage();
			const put = vi.spyOn(storage, "put");

			await new DurableObjectConnector(storage).send({});

			expect(put).not.toHaveBeenCalled();
		});
	});

	it("serves a store that starts later from the same storage", async () => {
		const storage = new MemoryStorage();
		const first = connect(storage);

		await first.sync.ready();
		addTicket(first.store, "First");
		await settle();
		first.sync.dispose();

		const second = connect(storage);

		await second.sync.ready();

		expect(second.store.query((state) => state.tickets.map((ticket) => ticket.title))).toStrictEqual(["First"]);
	});
});
