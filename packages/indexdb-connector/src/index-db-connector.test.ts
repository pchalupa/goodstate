import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { ConnectorDelegate } from "@goodstate/sync-engine/connector";
import { Time } from "@goodstate/time";
import { afterEach, describe, expect, it, vi } from "vitest";

import { IndexDbUninitializedError } from "./errors/index-db-uninitialized-error";
import { IndexDb } from "./index-db";
import { IndexDbConnector } from "./index-db-connector";

const schema = new Schema({ tickets: array(object({ title: string() })), language: string() });
const roots = Object.keys(schema.properties);
const entry = { key: "language", data: "cs", metadata: { kind: "register" } };

const read = async (name: string, field: string) => {
	const repository = new IndexDb(name);

	await repository.init(roots);

	const { [field]: stored } = await repository.get([field]);

	repository.close();

	return stored;
};

const write = async (name: string, entries: Record<string, unknown>, names: readonly string[] = roots) => {
	const repository = new IndexDb(name);

	await repository.init(names);
	await repository.set(entries);
	repository.close();
};

const deleteDatabase = (name: string) =>
	new Promise((resolve, reject) => {
		const request = indexedDB.deleteDatabase(name);

		request.onsuccess = resolve;
		request.onerror = reject;
	});

const createDelegate = () => ({
	connectorDidReceive: vi.fn<ConnectorDelegate["connectorDidReceive"]>(),
	connectorDidReconnect: vi.fn<ConnectorDelegate["connectorDidReconnect"]>(),
	connectorDidFail: vi.fn<ConnectorDelegate["connectorDidFail"]>(),
	connectorDidClose: vi.fn<ConnectorDelegate["connectorDidClose"]>(),
});

const controllers: AbortController[] = [];
const connectors: IndexDbConnector[] = [];

const open = async (name: string, names: readonly string[] = roots) => {
	const connector = new IndexDbConnector(name);
	const delegate = createDelegate();
	const controller = new AbortController();

	connector.delegate = delegate;
	connectors.push(connector);
	controllers.push(controller);
	await connector.open(controller.signal, names);

	return { connector, delegate, controller };
};

describe("IndexDbConnector", () => {
	afterEach(() => {
		for (const controller of controllers.splice(0)) controller.abort();

		for (const connector of connectors.splice(0)) connector.close();

		vi.restoreAllMocks();
	});

	it("creates a store for every root and delivers what they hold in one batch before resolving", async () => {
		const name = crypto.randomUUID();

		await write(name, { language: entry }, ["language"]);

		const { delegate } = await open(name);

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry });
		expect(await read(name, "tickets")).toBeUndefined();
	});

	it("delivers an empty batch when nothing is stored", async () => {
		const { delegate } = await open(crypto.randomUUID());

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({});
	});

	it("opens a database under the given name", async () => {
		const name = crypto.randomUUID();
		const indexedDbOpen = vi.spyOn(indexedDB, "open");

		await open(name);

		expect(indexedDbOpen).toHaveBeenCalledExactlyOnceWith(name, undefined);
	});

	it("opens the default database when no name is given", async () => {
		const connector = new IndexDbConnector();

		connectors.push(connector);
		await connector.open(new AbortController().signal, roots);

		expect((await indexedDB.databases()).map((database) => database.name)).toContain("goodstate-default");
	});

	it("rejects and delivers nothing when the database cannot be opened", async () => {
		const blocked = new Error("blocked");

		vi.spyOn(indexedDB, "open").mockImplementation(() => {
			throw blocked;
		});

		const connector = new IndexDbConnector(crypto.randomUUID());
		const delegate = createDelegate();

		connector.delegate = delegate;

		await expect(connector.open(new AbortController().signal, roots)).rejects.toBe(blocked);
		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
	});

	it("closes the database and delivers nothing when the signal aborts while it opens", async () => {
		const close = vi.spyOn(IDBDatabase.prototype, "close");
		const connector = new IndexDbConnector(crypto.randomUUID());
		const delegate = createDelegate();
		const controller = new AbortController();

		connector.delegate = delegate;

		const opening = connector.open(controller.signal, roots);

		controller.abort();
		await opening;

		expect(close).toHaveBeenCalledOnce();
		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
	});

	it("writes every entry of a batch in one transaction", async () => {
		const name = crypto.randomUUID();
		const { connector } = await open(name);
		const transaction = vi.spyOn(IDBDatabase.prototype, "transaction");
		const tickets = { ...entry, key: "tickets", data: [] };

		await connector.send({ language: entry, tickets });

		expect(transaction).toHaveBeenCalledExactlyOnceWith(["language", "tickets"], "readwrite");
		expect(await read(name, "language")).toStrictEqual(entry);
		expect(await read(name, "tickets")).toStrictEqual(tickets);
	});

	it("rejects a send to a store that doesn't exist", async () => {
		const { connector } = await open(crypto.randomUUID());

		await expect(connector.send({ theme: entry })).rejects.toMatchObject({ name: "NotFoundError" });
	});

	it("rejects a send after closing", async () => {
		const { connector, delegate } = await open(crypto.randomUUID());

		connector.close();

		await expect(connector.send({ language: entry })).rejects.toThrow(IndexDbUninitializedError);
		expect(delegate.connectorDidClose).not.toHaveBeenCalled();
	});

	it("reloads, delivers the state again and reports a reconnect when another connection upgrades the database", async () => {
		const name = crypto.randomUUID();
		const { delegate } = await open(name);

		delegate.connectorDidReceive.mockClear();
		await write(name, { language: entry }, [...roots, "posts"]);

		await vi.waitFor(() => {
			expect(delegate.connectorDidReconnect).toHaveBeenCalledOnce();
		});
		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry });
		expect(delegate.connectorDidReceive.mock.invocationCallOrder[0]).toBeLessThan(
			delegate.connectorDidReconnect.mock.invocationCallOrder[0] ?? 0,
		);
		expect(delegate.connectorDidFail).not.toHaveBeenCalled();
		expect(delegate.connectorDidClose).not.toHaveBeenCalled();
	});

	it("holds a send made while it reopens until the database is open again", async () => {
		const name = crypto.randomUUID();
		const { connector, delegate } = await open(name);
		const newer = new IndexDb(name);

		await newer.init([...roots, "posts"]);
		newer.close();

		expect(delegate.connectorDidReconnect).not.toHaveBeenCalled();
		await expect(connector.send({ language: entry })).resolves.toBeUndefined();
		expect(delegate.connectorDidReconnect).toHaveBeenCalledOnce();
		expect(await read(name, "language")).toStrictEqual(entry);
	});

	it("reports a failed reopen and gives up", async () => {
		const name = crypto.randomUUID();
		const { delegate } = await open(name);
		const failure = new Error("unreadable");

		vi.spyOn(IndexDb.prototype, "get").mockRejectedValueOnce(failure);
		delegate.connectorDidReceive.mockClear();
		await write(name, {}, [...roots, "posts"]);

		await vi.waitFor(() => {
			expect(delegate.connectorDidClose).toHaveBeenCalledOnce();
		});
		expect(delegate.connectorDidFail).toHaveBeenCalledExactlyOnceWith(failure);
		expect(delegate.connectorDidFail.mock.invocationCallOrder[0]).toBeLessThan(
			delegate.connectorDidClose.mock.invocationCallOrder[0] ?? 0,
		);
		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
		expect(delegate.connectorDidReconnect).not.toHaveBeenCalled();
	});

	it("gives up without reopening when another connection deletes the database", async () => {
		const name = crypto.randomUUID();
		const { delegate } = await open(name);
		const indexedDbOpen = vi.spyOn(indexedDB, "open");

		await deleteDatabase(name);

		expect(delegate.connectorDidClose).toHaveBeenCalledOnce();
		expect(delegate.connectorDidReconnect).not.toHaveBeenCalled();
		expect(indexedDbOpen).not.toHaveBeenCalled();
	});

	it("closes the database without calling connectorDidClose", async () => {
		const { connector, delegate } = await open(crypto.randomUUID());
		const close = vi.spyOn(IDBDatabase.prototype, "close");

		connector.close();

		expect(close).toHaveBeenCalledOnce();
		expect(delegate.connectorDidClose).not.toHaveBeenCalled();
	});
});

describe("SyncEngine with an IndexDbConnector", () => {
	const engines: SyncEngine[] = [];

	const connect = async (store: Store, name?: string) => {
		const engine = new SyncEngine(store, new IndexDbConnector(name));
		const onError = vi.fn();

		engines.push(engine);
		engine.onError(onError);
		engine.connect();
		await engine.ready();

		return { engine, onError };
	};

	afterEach(() => {
		for (const engine of engines.splice(0)) engine.dispose();

		vi.restoreAllMocks();
	});

	it("persists existing edits only after an explicitly constructed engine connects", async () => {
		const name = crypto.randomUUID();
		const store = new Store(schema);
		const indexedDbOpen = vi.spyOn(indexedDB, "open");
		const engine = new SyncEngine(store, new IndexDbConnector(name));

		engines.push(engine);
		store.mutate((draft) => {
			draft.language = "cs";
		});
		await new Promise((resolve) => setTimeout(resolve));

		expect(engine.idle).toBe(true);
		expect(indexedDbOpen).not.toHaveBeenCalled();

		engine.connect();

		await vi.waitFor(async () => {
			expect(await read(name, "language")).toMatchObject({ data: "cs" });
		});
	});

	it("restores each field from the database by name", async () => {
		const name = crypto.randomUUID();

		await write(name, { language: new LWWRegister("cs", "language", Time.now()).encode() });

		const store = new Store(schema);

		await connect(store, name);

		expect(store.query((state) => state).language).toBe("cs");
	});

	it("stores every field on connecting and each later change", async () => {
		const name = crypto.randomUUID();
		const store = new Store(schema);

		await connect(store, name);
		store.mutate((draft) => {
			draft.language = "cs";
		});

		await vi.waitFor(async () => {
			expect(await read(name, "language")).toMatchObject({ key: "language", data: "cs" });
		});
		expect(await read(name, "tickets")).toMatchObject({ key: "tickets" });
	});

	it("stores every field changed by one commit in one transaction", async () => {
		const name = crypto.randomUUID();
		const store = new Store(schema);
		const { engine } = await connect(store, name);

		await engine.flush();

		const set = vi.spyOn(IndexDb.prototype, "set");

		store.mutate((draft) => {
			draft.language = "cs";
			draft.tickets.push({ title: "First" });
		});
		await engine.flush();

		expect(set).toHaveBeenCalledExactlyOnceWith({
			tickets: expect.objectContaining({ key: "tickets" }),
			language: expect.objectContaining({ data: "cs" }),
		});
		await vi.waitFor(async () => {
			expect(await read(name, "language")).toMatchObject({ data: "cs" });
		});
		expect(await read(name, "tickets")).toMatchObject({ data: [expect.anything()] });
	});

	it("reads and writes nothing when the database cannot be opened", async () => {
		vi.spyOn(indexedDB, "open").mockImplementation(() => {
			throw new Error("blocked");
		});

		const store = new Store(schema);
		const engine = new SyncEngine(store, new IndexDbConnector(crypto.randomUUID()));
		const onError = vi.fn();
		const set = vi.spyOn(IndexDb.prototype, "set");

		engines.push(engine);
		engine.onError(onError);
		engine.connect();

		await vi.waitFor(() => {
			expect(engine.disconnected).toBe(true);
		});
		store.mutate((draft) => {
			draft.language = "cs";
		});

		expect(onError).toHaveBeenCalledExactlyOnceWith(new Error("blocked"));
		expect(set).not.toHaveBeenCalled();
	});

	it("reports a stored entry that can't be decoded, still connects and overwrites it", async () => {
		const name = crypto.randomUUID();

		await write(name, { language: {} });

		const { engine, onError } = await connect(new Store(schema), name);

		expect(engine.connected).toBe(true);
		expect(onError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: "EncodedEntityMalformedError" }));
		await vi.waitFor(async () => {
			expect(await read(name, "language")).toMatchObject({ key: "language", data: "" });
		});
	});

	it("reopens the database, pushes the full state and keeps storing changes when another connection upgrades it", async () => {
		const name = crypto.randomUUID();
		const store = new Store(schema);
		const { engine, onError } = await connect(store, name);
		const set = vi.spyOn(IndexDb.prototype, "set");

		await write(name, {}, [...roots, "posts"]);

		await vi.waitFor(() => {
			expect(set).toHaveBeenCalledWith({
				tickets: expect.objectContaining({ key: "tickets" }),
				language: expect.objectContaining({ key: "language" }),
			});
		});
		store.mutate((draft) => {
			draft.language = "cs";
		});

		await vi.waitFor(async () => {
			expect(await read(name, "language")).toMatchObject({ data: "cs" });
		});
		expect(engine.connected).toBe(true);
		expect(onError).not.toHaveBeenCalled();
	});

	it("disconnects without recreating the database when another connection deletes it", async () => {
		const name = crypto.randomUUID();
		const store = new Store(schema);
		const { engine } = await connect(store, name);
		const indexedDbOpen = vi.spyOn(indexedDB, "open");
		const set = vi.spyOn(IndexDb.prototype, "set");

		await deleteDatabase(name);
		store.mutate((draft) => {
			draft.language = "cs";
		});

		expect(engine.disconnected).toBe(true);
		expect((await indexedDB.databases()).map((database) => database.name)).not.toContain(name);
		expect(set).not.toHaveBeenCalled();
		expect(indexedDbOpen).not.toHaveBeenCalled();
	});

	it("closes the database on dispose", async () => {
		const { engine } = await connect(new Store(schema), crypto.randomUUID());
		const close = vi.spyOn(IDBDatabase.prototype, "close");

		engine.dispose();

		expect(close).toHaveBeenCalledOnce();
	});

	it("closes a database that finishes opening after dispose", async () => {
		const close = vi.spyOn(IDBDatabase.prototype, "close");
		const engine = new SyncEngine(new Store(schema), new IndexDbConnector(crypto.randomUUID()));

		engine.connect();
		engine.dispose();

		await vi.waitFor(() => {
			expect(close).toHaveBeenCalledOnce();
		});

		await new Promise((resolve) => setTimeout(resolve));

		expect(close).toHaveBeenCalledOnce();
	});
});
