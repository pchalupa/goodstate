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

const writeFromAnotherTab = (key: string, newValue: string) => {
	localStorage.setItem(key, newValue);
	dispatchEvent(new StorageEvent("storage", { key, newValue, storageArea: localStorage }));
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
		const tickets = { ...entry, key: "tickets", data: [] };

		localStorage.setItem("todos:language", JSON.stringify(entry));
		localStorage.setItem("todos:tickets", JSON.stringify(tickets));
		localStorage.setItem("todos:theme", JSON.stringify(entry));
		localStorage.setItem("goodstate-default:owner", JSON.stringify(entry));

		const { delegate } = await open("todos", ["tickets", "language", "owner"]);

		expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ tickets, language: entry });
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

	it("stops delivering what other tabs write once the signal aborts", async () => {
		const { delegate, controller } = await open();

		delegate.connectorDidReceive.mockClear();
		controller.abort();
		writeFromAnotherTab("goodstate-default:language", JSON.stringify(entry));

		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
	});
});

describe("SyncEngine with a LocalStorageConnector", () => {
	afterEach(() => {
		for (const engine of engines.splice(0)) engine.dispose();

		vi.restoreAllMocks();
		localStorage.clear();
	});

	it("restores what an earlier engine persisted", async () => {
		const first = await connect("todos");

		first.store.mutate((draft) => {
			draft.language = "cs";
			draft.tickets.push({ title: "First" });
		});
		await first.sync.flush();
		first.sync.dispose();

		const second = await connect("todos");

		expect(second.store.query((state) => state)).toStrictEqual({ tickets: [{ title: "First" }], language: "cs" });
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
