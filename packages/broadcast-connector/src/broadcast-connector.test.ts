import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { ConnectorDelegate } from "@goodstate/sync-engine/connector";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BroadcastConnector } from "./broadcast-connector";

const schema = new Schema({ tickets: array(object({ title: string() })), language: string() });

const flush = () => new Promise((resolve) => setTimeout(resolve, 20));

const engines: SyncEngine[] = [];

const connect = (name: string) => {
	const store = new Store(schema);
	const sync = new SyncEngine(store, new BroadcastConnector(name));

	engines.push(sync);
	sync.connect();

	return { store, sync };
};

const entry = { key: "language", data: "cs", metadata: { kind: "register" } };

const createDelegate = () => ({
	connectorDidReceive: vi.fn<ConnectorDelegate["connectorDidReceive"]>(),
	connectorDidReconnect: vi.fn<ConnectorDelegate["connectorDidReconnect"]>(),
	connectorDidFail: vi.fn<ConnectorDelegate["connectorDidFail"]>(),
	connectorDidClose: vi.fn<ConnectorDelegate["connectorDidClose"]>(),
});

const post = (name: string, message: unknown) => {
	const channel = new BroadcastChannel(name);

	// oxlint-disable-next-line unicorn/require-post-message-target-origin broadcast channels take no target origin
	channel.postMessage(message);
	channel.close();
};

describe("BroadcastConnector", () => {
	const connectors: BroadcastConnector[] = [];

	const open = async (name: string) => {
		const connector = new BroadcastConnector(name);
		const delegate = createDelegate();

		connector.delegate = delegate;
		connectors.push(connector);
		await connector.open();

		return { connector, delegate };
	};

	afterEach(() => {
		for (const connector of connectors.splice(0)) connector.close();

		vi.restoreAllMocks();
	});

	it("uses the default channel when no name is given", async () => {
		const channel = vi.spyOn(globalThis, "BroadcastChannel");
		const connector = new BroadcastConnector();

		connectors.push(connector);
		await connector.open();

		expect(channel).toHaveBeenCalledExactlyOnceWith("goodstate-default");
	});

	it("delivers the entries of each message posted on the channel", async () => {
		const name = crypto.randomUUID();
		const { delegate } = await open(name);

		post(name, { type: "entries", entries: { language: entry } });

		await vi.waitFor(() => {
			expect(delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry });
		});
	});

	it("ignores a message that isn't an entries message", async () => {
		const name = crypto.randomUUID();
		const { delegate } = await open(name);

		post(name, { type: "unknown", entries: { language: entry } });
		await flush();

		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
		expect(delegate.connectorDidFail).not.toHaveBeenCalled();
	});

	it("posts each batch as one entries message", async () => {
		const name = crypto.randomUUID();
		const first = await open(name);
		const second = await open(name);
		const theme = { ...entry, key: "theme", data: "dark" };

		await first.connector.send({ language: entry, theme });

		await vi.waitFor(() => {
			expect(second.delegate.connectorDidReceive).toHaveBeenCalledExactlyOnceWith({ language: entry, theme });
		});
		expect(first.delegate.connectorDidReceive).not.toHaveBeenCalled();
	});

	it("rejects a batch the channel can't clone", async () => {
		const { connector } = await open(crypto.randomUUID());

		await expect(connector.send({ language: () => undefined })).rejects.toMatchObject({ name: "DataCloneError" });
	});

	it("leaves the channel on close, so it receives and posts nothing, without calling connectorDidClose", async () => {
		const name = crypto.randomUUID();
		const { connector, delegate } = await open(name);
		const other = await open(name);

		connector.close();
		post(name, { type: "entries", entries: { language: entry } });
		await connector.send({ language: entry });
		await flush();

		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
		expect(delegate.connectorDidClose).not.toHaveBeenCalled();
		expect(other.delegate.connectorDidReceive).toHaveBeenCalledOnce();
	});
});

describe("SyncEngine with a BroadcastConnector", () => {
	afterEach(() => {
		for (const engine of engines.splice(0)) engine.dispose();

		vi.restoreAllMocks();
	});

	it("shares existing edits only after an explicitly constructed engine connects", async () => {
		const name = crypto.randomUUID();
		const first = connect(name);
		const store = new Store(schema);
		const channel = vi.spyOn(globalThis, "BroadcastChannel");
		const sync = new SyncEngine(store, new BroadcastConnector(name));

		engines.push(sync);
		store.mutate((draft) => {
			draft.language = "cs";
		});
		await flush();

		expect(sync.idle).toBe(true);
		expect(channel).not.toHaveBeenCalled();
		expect(first.store.query((state) => state).language).toBe("");

		sync.connect();

		await vi.waitFor(() => {
			expect(first.store.query((state) => state).language).toBe("cs");
		});
	});
});
