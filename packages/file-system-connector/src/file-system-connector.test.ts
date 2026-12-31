import { constants, mkdtemp, open, readFile, rm, writeFile, type FileHandle } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { ConnectorDelegate } from "@goodstate/sync-engine/connector";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FileMalformedError } from "./errors/file-malformed-error";
import { FileSystemConnector } from "./file-system-connector";

const schema = new Schema({ tickets: array(object({ title: string() })), language: string() });
const entry = { key: "language", data: "cs", metadata: { kind: "register" } };
const theme = { ...entry, key: "theme", data: "dark" };

const engines: SyncEngine[] = [];
const files: FileHandle[] = [];

let directory = "";
let path = "";

const saved = async (): Promise<unknown> => JSON.parse(await readFile(path, "utf8"));

const openFile = async (flags: string | number = constants.O_RDWR | constants.O_CREAT) => {
	const file = await open(path, flags);

	files.push(file);

	return file;
};

const create = (file: FileHandle) => {
	const connector = new FileSystemConnector(file);
	const delegate = {
		connectorDidReceive: vi.fn<ConnectorDelegate["connectorDidReceive"]>(),
		connectorDidReconnect: vi.fn<ConnectorDelegate["connectorDidReconnect"]>(),
		connectorDidFail: vi.fn<ConnectorDelegate["connectorDidFail"]>(),
		connectorDidClose: vi.fn<ConnectorDelegate["connectorDidClose"]>(),
	};

	connector.delegate = delegate;

	return { connector, delegate, controller: new AbortController() };
};

const load = async (file: FileHandle) => {
	const created = create(file);

	await created.connector.open(created.controller.signal);

	return created;
};

const failToLoad = async (file: FileHandle) => {
	const { connector, delegate, controller } = create(file);
	const error: unknown = await connector.open(controller.signal).then(
		() => undefined,
		(reason: unknown) => reason,
	);

	return { delegate, error };
};

const connect = (file: FileHandle) => {
	const store = new Store(schema);
	const sync = new SyncEngine(store, new FileSystemConnector(file));
	const onError = vi.fn<(error: unknown) => void>();

	engines.push(sync);
	sync.onError(onError);
	sync.connect();

	return { store, sync, onError };
};

describe("FileSystemConnector", () => {
	beforeEach(async () => {
		directory = await mkdtemp(join(tmpdir(), "goodstate-file-system-connector-"));
		path = join(directory, "state.json");
	});

	afterEach(async () => {
		for (const engine of engines.splice(0)) engine.dispose();

		for (const file of files.splice(0)) await file.close();

		await rm(directory, { recursive: true });
		vi.restoreAllMocks();
	});

	it("delivers every saved root in one batch before resolving", async () => {
		await writeFile(path, JSON.stringify({ language: entry, theme }));

		const { delegate } = await load(await openFile());

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry, theme });
	});

	it.each(["", " \n"])("delivers an empty batch when the file holds %j", async (content) => {
		await writeFile(path, content);

		const { delegate } = await load(await openFile());

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({});
	});

	it("loads a file with a byte order mark and a trailing newline", async () => {
		await writeFile(path, `\uFEFF${JSON.stringify({ language: entry })}\n`);

		const { delegate } = await load(await openFile());

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry });
	});

	it.each([
		["isn't JSON", "{"],
		["is an array", "[]"],
		["is a string", '"cs"'],
		["is null", "null"],
	])("rejects, delivers nothing and leaves the file alone when it %s", async (_reason, content) => {
		await writeFile(path, content);

		const { delegate, error } = await failToLoad(await openFile());

		expect(FileMalformedError.is(error)).toBe(true);
		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
		await expect(readFile(path, "utf8")).resolves.toBe(content);
	});

	it("keeps the SyntaxError as the cause when the file isn't JSON", async () => {
		await writeFile(path, "{");

		const { error } = await failToLoad(await openFile());

		expect(error).toMatchObject({ name: "FileMalformedError", cause: expect.any(SyntaxError) });
	});

	it("delivers nothing when the connection closes while the file loads", async () => {
		await writeFile(path, JSON.stringify({ language: entry }));

		const { connector, delegate, controller } = create(await openFile());
		const opening = connector.open(controller.signal);

		controller.abort();
		await opening;

		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
	});

	it("writes every batch over the saved roots and keeps the others", async () => {
		await writeFile(path, JSON.stringify({ theme, language: theme }));

		const { connector } = await load(await openFile());

		await connector.send({ language: entry });
		await connector.send({ tickets: entry });

		await expect(saved()).resolves.toStrictEqual({ theme, language: entry, tickets: entry });
	});

	it("loads and saves a file opened for appending", async () => {
		await writeFile(path, JSON.stringify({ language: entry, theme }));

		const { connector, delegate } = await load(await openFile("a+"));

		await connector.send({ language: theme });

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry, theme });
		await expect(saved()).resolves.toStrictEqual({ language: theme, theme });
	});

	it("keeps what another program wrote to the roots a batch doesn't change", async () => {
		await writeFile(path, JSON.stringify({ language: theme }));

		const { connector } = await load(await openFile());

		await writeFile(path, JSON.stringify({ language: theme, theme }));
		await connector.send({ language: entry });

		await expect(saved()).resolves.toStrictEqual({ language: entry, theme });
	});

	it("loads the file only after a save in progress has finished", async () => {
		await writeFile(path, JSON.stringify({ language: theme }));

		const { connector, delegate, controller } = create(await openFile());
		const saving = connector.send({ language: entry });

		await connector.open(controller.signal);
		await saving;

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry });
	});

	it("serves a store that starts later from the same file", async () => {
		const first = connect(await openFile());

		await first.sync.ready();
		first.store.mutate((draft) => {
			draft.language = "cs";
		});
		await first.sync.flush();
		first.sync.dispose();

		const second = connect(await openFile());

		await second.sync.ready();

		expect(second.store.query((state) => state.language)).toBe("cs");
	});

	it("writes an edit to the file as one compact JSON object of entries", async () => {
		const { store, sync } = connect(await openFile());

		await sync.ready();
		store.mutate((draft) => {
			draft.tickets.push({ title: "První 🐎" });
		});
		await sync.flush();

		await expect(readFile(path, "utf8")).resolves.toBe(JSON.stringify(store.encode().data));
	});

	it("ignores a root the schema doesn't declare and keeps it in the file", async () => {
		await writeFile(path, JSON.stringify({ theme }));

		const { store, sync, onError } = connect(await openFile());

		await sync.ready();
		store.mutate((draft) => {
			draft.language = "cs";
		});
		await sync.flush();

		expect(onError).not.toHaveBeenCalled();
		await expect(saved()).resolves.toStrictEqual({ theme, ...store.encode().data });
	});

	it("reports a failed connection and overwrites nothing when the file isn't a JSON object", async () => {
		await writeFile(path, "{");

		const { sync, onError } = connect(await openFile());

		await expect(sync.ready()).rejects.toThrow("The sync engine disconnected");
		expect(onError).toHaveBeenCalledExactlyOnceWith(expect.any(FileMalformedError));
		await expect(readFile(path, "utf8")).resolves.toBe("{");
	});

	it("reports a root that can't be decoded, connects and saves its own state over every root", async () => {
		await writeFile(path, JSON.stringify({ ...new Store(schema).encode().data, language: {} }));

		const { store, sync, onError } = connect(await openFile());

		await sync.ready();
		await sync.flush();

		expect(onError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: "EncodedEntityMalformedError" }));
		await expect(readFile(path, "utf8")).resolves.toBe(JSON.stringify(store.encode().data));
	});

	it("reports a failed save and writes its roots with the next change", async () => {
		const file = await openFile();
		const { store, sync, onError } = connect(file);
		const failure = Object.assign(new Error("No space left on device"), { code: "ENOSPC" });

		await sync.ready();
		await sync.flush();
		vi.spyOn(file, "write").mockRejectedValueOnce(failure);
		store.mutate((draft) => {
			draft.language = "cs";
		});

		await expect(sync.flush()).rejects.toBe(failure);
		expect(onError).toHaveBeenCalledExactlyOnceWith(failure);
		expect(sync.connected).toBe(true);

		store.mutate((draft) => {
			draft.tickets.push({ title: "First" });
		});
		await sync.flush();

		await expect(readFile(path, "utf8")).resolves.toBe(JSON.stringify(store.encode().data));
	});

	it("reports a save to a file another program broke and leaves the file alone", async () => {
		const { store, sync, onError } = connect(await openFile());

		await sync.ready();
		await sync.flush();
		await writeFile(path, "{");
		store.mutate((draft) => {
			draft.language = "cs";
		});

		await expect(sync.flush()).rejects.toBeInstanceOf(FileMalformedError);
		expect(onError).toHaveBeenCalledExactlyOnceWith(expect.any(FileMalformedError));
		expect(sync.connected).toBe(true);
		await expect(readFile(path, "utf8")).resolves.toBe("{");
	});

	it("reports a save to a file the app closed", async () => {
		const file = await openFile();
		const { store, sync, onError } = connect(file);

		await sync.ready();
		await sync.flush();
		await file.close();
		store.mutate((draft) => {
			draft.language = "cs";
		});

		await expect(sync.flush()).rejects.toMatchObject({ code: "EBADF" });
		expect(onError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ code: "EBADF" }));
	});

	it("loads what another program wrote when the engine reconnects", async () => {
		const other = new Store(schema);

		await writeFile(path, JSON.stringify(other.encode().data));

		const { store, sync } = connect(await openFile());

		await sync.ready();
		await sync.flush();
		other.mutate((draft) => {
			draft.language = "cs";
		});
		await writeFile(path, JSON.stringify(other.encode().data));
		sync.reconnect();
		await sync.ready();

		expect(store.query((state) => state.language)).toBe("cs");
	});

	it("finishes a save in progress when the engine is disposed", async () => {
		const { store, sync, onError } = connect(await openFile());

		await sync.ready();
		await sync.flush();
		store.mutate((draft) => {
			draft.language = "cs";
		});
		await Promise.resolve();
		sync.dispose();

		await vi.waitFor(async () => {
			await expect(saved()).resolves.toMatchObject({ language: { data: "cs" } });
		});
		expect(onError).not.toHaveBeenCalled();
	});

	it("leaves the file open when the engine is disposed", async () => {
		const file = await openFile();
		const { sync } = connect(file);

		await sync.ready();
		await sync.flush();
		sync.dispose();

		await expect(file.stat()).resolves.toBeDefined();
	});
});
