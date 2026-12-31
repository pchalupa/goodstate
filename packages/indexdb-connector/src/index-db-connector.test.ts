import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { ConnectorDelegate } from "@goodstate/sync-engine/connector";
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

const write = async (name: string, entries: Record<string, unknown>, names: readonly string[]) => {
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
		const theme = { ...entry, key: "theme", data: "dark" };

		await write(name, { language: entry, theme }, ["language", "theme"]);

		const { delegate } = await open(name, ["tickets", "language", "theme"]);

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry, theme });
		expect(await read(name, "tickets")).toBeUndefined();
	});

	it("opens the default database when no name is given", async () => {
		const connector = new IndexDbConnector();

		connectors.push(connector);
		await connector.open(new AbortController().signal, roots);

		expect((await indexedDB.databases()).map((database) => database.name)).toContain("goodstate-default");
	});

	it("rejects and delivers nothing when the request to open the database fails", async () => {
		const name = crypto.randomUUID();
		const connector = new IndexDbConnector(name);
		const delegate = createDelegate();
		const openDatabase = indexedDB.open.bind(indexedDB);

		await write(name, {}, ["language"]);
		await write(name, {}, roots);
		vi.spyOn(indexedDB, "open").mockImplementationOnce((databaseName) => openDatabase(databaseName, 1));
		connector.delegate = delegate;

		await expect(connector.open(new AbortController().signal, roots)).rejects.toMatchObject({ name: "VersionError" });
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

	it("keeps the database open when it's opened again while it reopens", async () => {
		const name = crypto.randomUUID();
		const { connector, delegate, controller } = await open(name);
		const newer = new IndexDb(name);

		await newer.init([...roots, "posts"]);
		newer.close();

		expect(delegate.connectorDidReconnect).not.toHaveBeenCalled();

		controller.abort();
		connector.close();
		await connector.open(new AbortController().signal, roots);

		await expect(connector.send({ language: entry })).resolves.toBeUndefined();
	});

	it("doesn't recreate a deleted database when the signal aborts while it waits for a reopen", async () => {
		const name = crypto.randomUUID();
		const { connector, delegate, controller } = await open(name);
		const newer = new IndexDb(name);
		const next = new AbortController();

		await newer.init([...roots, "posts"]);
		newer.close();

		expect(delegate.connectorDidReconnect).not.toHaveBeenCalled();

		controller.abort();
		connector.close();

		const opening = connector.open(next.signal, roots);

		next.abort();
		connector.close();
		await deleteDatabase(name);
		await opening;

		expect((await indexedDB.databases()).map((database) => database.name)).not.toContain(name);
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

	it("closes the database and reports nothing when the signal aborts while it reopens", async () => {
		const name = crypto.randomUUID();
		const { delegate, controller } = await open(name);
		const get = vi.spyOn(IndexDb.prototype, "get").mockImplementationOnce(async () => {
			controller.abort();

			return { language: entry };
		});

		delegate.connectorDidReceive.mockClear();
		await write(name, {}, [...roots, "posts"]);
		await vi.waitFor(() => {
			expect(get).toHaveBeenCalledOnce();
		});
		await deleteDatabase(name);

		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
		expect(delegate.connectorDidReconnect).not.toHaveBeenCalled();
		expect(delegate.connectorDidClose).not.toHaveBeenCalled();
	});

	it("reports nothing when a reopen fails after the signal aborted", async () => {
		const name = crypto.randomUUID();
		const { delegate, controller } = await open(name);
		const get = vi.spyOn(IndexDb.prototype, "get").mockImplementationOnce(async () => {
			controller.abort();

			throw new Error("unreadable");
		});

		await write(name, {}, [...roots, "posts"]);
		await vi.waitFor(() => {
			expect(get).toHaveBeenCalledOnce();
		});
		await new Promise((resolve) => setTimeout(resolve));

		expect(delegate.connectorDidFail).not.toHaveBeenCalled();
		expect(delegate.connectorDidClose).not.toHaveBeenCalled();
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

	it("closes the database without calling connectorDidClose and rejects a later send", async () => {
		const { connector, delegate } = await open(crypto.randomUUID());
		const close = vi.spyOn(IDBDatabase.prototype, "close");

		connector.close();

		expect(close).toHaveBeenCalledOnce();
		expect(delegate.connectorDidClose).not.toHaveBeenCalled();
		await expect(connector.send({ language: entry })).rejects.toThrow(IndexDbUninitializedError);
	});
});

describe("SyncEngine with an IndexDbConnector", () => {
	const engines: SyncEngine[] = [];

	afterEach(() => {
		for (const engine of engines.splice(0)) engine.dispose();
	});

	it("restores what an earlier engine persisted", async () => {
		const name = crypto.randomUUID();
		const first = new Store(schema);
		const second = new Store(schema);
		const persisting = new SyncEngine(first, new IndexDbConnector(name));
		const restoring = new SyncEngine(second, new IndexDbConnector(name));

		engines.push(persisting, restoring);
		persisting.connect();
		await persisting.ready();
		first.mutate((draft) => {
			draft.language = "cs";
			draft.tickets.push({ title: "First" });
		});
		await persisting.flush();
		persisting.dispose();
		restoring.connect();
		await restoring.ready();

		expect(second.query((state) => state)).toStrictEqual({ tickets: [{ title: "First" }], language: "cs" });
	});
});
