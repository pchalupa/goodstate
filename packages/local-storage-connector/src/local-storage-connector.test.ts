import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { ConnectorDelegate } from "@goodstate/sync-engine/connector";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LocalStorageConnector } from "./local-storage-connector";

const schema = new Schema({ tickets: array(object({ title: string() })), language: string() });

const engines: SyncEngine[] = [];

const flush = () => new Promise((resolve) => setTimeout(resolve, 20));

const connect = async (name?: string) => {
	const store = new Store(schema);
	const sync = new SyncEngine(store, new LocalStorageConnector(name));
	const onError = vi.fn();

	engines.push(sync);
	sync.onError(onError);
	sync.connect();

	await vi.waitFor(() => {
		expect(sync.connected).toBe(true);
	});

	return { store, sync, onError };
};

const encodedLanguage = (language: string) => {
	const store = new Store(schema);

	store.mutate((draft) => {
		draft.language = language;
	});

	return JSON.stringify(store.encode().data.language);
};

const writeFromAnotherTab = (key: string | null, newValue: string | null) => {
	if (key !== null && newValue !== null) localStorage.setItem(key, newValue);

	if (key !== null && newValue === null) localStorage.removeItem(key);

	if (key === null) localStorage.clear();

	dispatchEvent(new StorageEvent("storage", { key, newValue, storageArea: localStorage }));
};

const stored = (key: string): unknown => {
	const value = localStorage.getItem(key);

	if (value === null) return undefined;

	return JSON.parse(value);
};

const entry = { key: "language", data: "cs", metadata: { kind: "register" } };

const createDelegate = () => ({
	connectorDidReceive: vi.fn<ConnectorDelegate["connectorDidReceive"]>(),
	connectorDidReconnect: vi.fn<ConnectorDelegate["connectorDidReconnect"]>(),
	connectorDidFail: vi.fn<ConnectorDelegate["connectorDidFail"]>(),
	connectorDidClose: vi.fn<ConnectorDelegate["connectorDidClose"]>(),
});

describe("LocalStorageConnector", () => {
	const controllers: AbortController[] = [];

	const open = async (name?: string, roots: readonly string[] = ["tickets", "language"]) => {
		const connector = new LocalStorageConnector(name);
		const delegate = createDelegate();
		const controller = new AbortController();

		connector.delegate = delegate;
		controllers.push(controller);
		await connector.open(controller.signal, roots);

		return { connector, delegate, controller };
	};

	afterEach(() => {
		for (const controller of controllers.splice(0)) controller.abort();

		vi.restoreAllMocks();
		localStorage.clear();
	});

	it("delivers every saved root in one batch before resolving and leaves out missing ones", async () => {
		localStorage.setItem("todos:language", JSON.stringify(entry));
		localStorage.setItem("todos:theme", JSON.stringify(entry));
		localStorage.setItem("goodstate-default:tickets", JSON.stringify(entry));

		const { delegate } = await open("todos");

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry });
	});

	it("delivers an empty batch when nothing is saved", async () => {
		const { delegate } = await open();

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({});
	});

	it("rejects and delivers nothing when a saved root isn't JSON", async () => {
		localStorage.setItem("goodstate-default:language", "{");

		const connector = new LocalStorageConnector();
		const delegate = createDelegate();
		const controller = new AbortController();

		connector.delegate = delegate;
		controllers.push(controller);

		await expect(connector.open(controller.signal, ["language"])).rejects.toThrow(SyntaxError);
		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
	});

	it("writes each entry of a batch as JSON under its own key", async () => {
		const { connector } = await open("todos");
		const theme = { ...entry, key: "theme", data: "dark" };

		await connector.send({ language: entry, theme });

		expect(localStorage.getItem("todos:language")).toBe(JSON.stringify(entry));
		expect(localStorage.getItem("todos:theme")).toBe(JSON.stringify(theme));
	});

	it("rejects a batch that exceeds the quota", async () => {
		const { connector } = await open();
		const quotaExceeded = new DOMException("The quota has been exceeded.", "QuotaExceededError");

		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw quotaExceeded;
		});

		await expect(connector.send({ language: entry })).rejects.toBe(quotaExceeded);
	});

	it("delivers an entry another tab writes as a batch of one root", async () => {
		const { delegate } = await open("todos");

		delegate.connectorDidReceive.mockClear();
		writeFromAnotherTab("todos:language", JSON.stringify(entry));

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry });
	});

	it("reports an entry another tab writes that isn't JSON and keeps listening", async () => {
		const { delegate } = await open();

		delegate.connectorDidReceive.mockClear();
		writeFromAnotherTab("goodstate-default:language", "{");
		writeFromAnotherTab("goodstate-default:language", JSON.stringify(entry));

		expect(delegate.connectorDidFail).toHaveBeenCalledExactlyOnceWith(expect.any(SyntaxError));
		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry });
		expect(delegate.connectorDidClose).not.toHaveBeenCalled();
	});

	it.each([
		["another name", "tasks:language", JSON.stringify(entry)],
		["a removed key", "goodstate-default:language", null],
		["a cleared storage", null, null],
	])("ignores %s", async (_reason, key, newValue) => {
		const { delegate } = await open();

		delegate.connectorDidReceive.mockClear();
		writeFromAnotherTab(key, newValue);

		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
		expect(delegate.connectorDidFail).not.toHaveBeenCalled();
	});

	it("stops delivering what other tabs write when the signal aborts", async () => {
		const { connector, delegate, controller } = await open();

		delegate.connectorDidReceive.mockClear();
		controller.abort();
		connector.close();
		writeFromAnotherTab("goodstate-default:language", JSON.stringify(entry));

		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
		expect(delegate.connectorDidClose).not.toHaveBeenCalled();
	});
});

describe("SyncEngine with a LocalStorageConnector", () => {
	afterEach(() => {
		for (const engine of engines.splice(0)) engine.dispose();

		vi.restoreAllMocks();
		localStorage.clear();
	});

	it("persists existing edits only after an explicitly constructed engine connects", async () => {
		const store = new Store(schema);
		const setItem = vi.spyOn(Storage.prototype, "setItem");
		const sync = new SyncEngine(store, new LocalStorageConnector());

		engines.push(sync);
		store.mutate((draft) => {
			draft.language = "cs";
		});
		await flush();

		expect(sync.idle).toBe(true);
		expect(setItem).not.toHaveBeenCalled();

		sync.connect();

		await vi.waitFor(() => {
			expect(stored("goodstate-default:language")).toMatchObject({ data: "cs" });
		});
	});

	it("stores each field under the default name", async () => {
		await connect();

		await vi.waitFor(() => {
			expect(stored("goodstate-default:language")).toMatchObject({ key: "language" });
		});
		expect(stored("goodstate-default:tickets")).toMatchObject({ key: "tickets" });
	});

	it("stores each field under the given name", async () => {
		await connect("todos");

		await vi.waitFor(() => {
			expect(stored("todos:language")).toMatchObject({ key: "language" });
		});
		expect(stored("goodstate-default:language")).toBeUndefined();
	});

	it("restores each stored field on connect", async () => {
		localStorage.setItem("todos:language", encodedLanguage("cs"));

		const { store } = await connect("todos");

		expect(store.query((state) => state).language).toBe("cs");
	});

	it("stores each field that changes after connecting", async () => {
		const { store } = await connect();

		store.mutate((draft) => {
			draft.tickets.push({ title: "First" });
		});

		await vi.waitFor(() => {
			expect(stored("goodstate-default:tickets")).toMatchObject({ key: "tickets" });
		});

		const restored = new Store(schema);

		restored.merge({ tickets: stored("goodstate-default:tickets") });

		expect(restored.query((state) => state).tickets).toStrictEqual([{ title: "First" }]);
	});

	it("writes each field of one commit under its own key", async () => {
		const { store } = await connect();
		const setItem = vi.spyOn(Storage.prototype, "setItem");

		store.mutate((draft) => {
			draft.language = "cs";
			draft.tickets.push({ title: "First" });
		});

		await vi.waitFor(() => {
			expect(setItem.mock.calls.map(([key]) => key)).toStrictEqual([
				"goodstate-default:tickets",
				"goodstate-default:language",
			]);
		});
		expect(stored("goodstate-default:language")).toMatchObject({ data: "cs" });
	});

	it("merges a field another tab writes", async () => {
		const { store } = await connect();

		writeFromAnotherTab("goodstate-default:language", encodedLanguage("cs"));

		expect(store.query((state) => state).language).toBe("cs");
	});

	it("ignores a write to a property outside the schema", async () => {
		const { store, onError } = await connect();

		writeFromAnotherTab("goodstate-default:theme", encodedLanguage("cs"));

		expect(store.query((state) => state).language).toBe("");
		expect(onError).not.toHaveBeenCalled();
	});

	it.each([
		["removes the key", "goodstate-default:language"],
		["clears the storage", null],
	])("keeps its state and writes it back when another tab %s", async (_reason, key) => {
		const { store, sync, onError } = await connect();

		writeFromAnotherTab("goodstate-default:language", encodedLanguage("cs"));
		writeFromAnotherTab(key, null);

		expect(store.query((state) => state).language).toBe("cs");
		expect(sync.connected).toBe(true);
		expect(onError).not.toHaveBeenCalled();

		store.mutate((draft) => {
			draft.language = "en";
		});

		await vi.waitFor(() => {
			expect(stored("goodstate-default:language")).toMatchObject({ data: "en" });
		});
	});

	it.each([
		["isn't JSON", "{", expect.any(SyntaxError)],
		["isn't an encoded entity", "{}", expect.objectContaining({ name: "EncodedEntityMalformedError" })],
	])("reports a write from another tab that %s and stays connected", async (_reason, value, error) => {
		const { store, sync, onError } = await connect();

		writeFromAnotherTab("goodstate-default:language", value);

		expect(onError).toHaveBeenCalledExactlyOnceWith(error);
		expect(sync.connected).toBe(true);
		expect(store.query((state) => state).language).toBe("");
	});

	it("reports a write that exceeds the quota and stays connected", async () => {
		const { store, sync, onError } = await connect();
		const quotaExceeded = new DOMException("The quota has been exceeded.", "QuotaExceededError");

		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw quotaExceeded;
		});
		store.mutate((draft) => {
			draft.language = "cs";
		});

		await vi.waitFor(() => {
			expect(onError).toHaveBeenCalledExactlyOnceWith(quotaExceeded);
		});
		expect(sync.connected).toBe(true);
	});

	it("reports a failed connection when localStorage is unavailable", async () => {
		const denied = new DOMException("Access is denied.", "SecurityError");

		vi.spyOn(globalThis, "localStorage", "get").mockImplementation(() => {
			throw denied;
		});

		const sync = new SyncEngine(new Store(schema), new LocalStorageConnector());
		const onError = vi.fn();

		engines.push(sync);
		sync.onError(onError);
		sync.connect();

		await vi.waitFor(() => {
			expect(sync.disconnected).toBe(true);
		});
		expect(onError).toHaveBeenCalledExactlyOnceWith(denied);
	});

	it("reports a failed connection and overwrites nothing when a stored field isn't JSON", async () => {
		localStorage.setItem("goodstate-default:language", "{");

		const sync = new SyncEngine(new Store(schema), new LocalStorageConnector());
		const onError = vi.fn();

		engines.push(sync);
		sync.onError(onError);
		sync.connect();

		await vi.waitFor(() => {
			expect(sync.disconnected).toBe(true);
		});
		expect(onError).toHaveBeenCalledExactlyOnceWith(expect.any(SyntaxError));
		expect(localStorage.getItem("goodstate-default:language")).toBe("{");
		expect(localStorage.getItem("goodstate-default:tickets")).toBeNull();
	});

	it("reports a stored field that isn't an encoded entity, still connects and overwrites it", async () => {
		localStorage.setItem("goodstate-default:language", "{}");

		const { sync, onError } = await connect();

		expect(sync.connected).toBe(true);
		expect(onError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: "EncodedEntityMalformedError" }));
		expect(stored("goodstate-default:language")).toMatchObject({ key: "language", data: "" });
	});

	it("stops merging writes from other tabs on dispose", async () => {
		const { store, sync } = await connect();

		sync.dispose();
		writeFromAnotherTab("goodstate-default:language", encodedLanguage("cs"));

		expect(store.query((state) => state).language).toBe("");
	});

	it("converges with another tab after concurrent edits without writing back and forth", async () => {
		const setItem = Storage.prototype.setItem;
		const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
			const oldValue = this.getItem(key);

			setItem.call(this, key, value);

			if (oldValue !== value) {
				setTimeout(() => dispatchEvent(new StorageEvent("storage", { key, newValue: value, storageArea: this })));
			}
		});
		const first = await connect();
		const second = await connect();

		first.store.mutate((draft) => {
			draft.language = "cs";
		});
		second.store.mutate((draft) => {
			draft.tickets.push({ title: "First" });
		});

		await vi.waitFor(() => {
			expect(first.store.query((state) => state)).toStrictEqual(second.store.query((state) => state));
			expect(first.store.query((state) => state)).toStrictEqual({ tickets: [{ title: "First" }], language: "cs" });
		});

		const writes = write.mock.calls.length;

		await flush();

		expect(write.mock.calls).toHaveLength(writes);
	});
});
