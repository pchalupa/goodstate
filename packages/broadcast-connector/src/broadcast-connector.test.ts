import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { ConnectorDelegate } from "@goodstate/sync-engine/connector";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BroadcastConnector } from "./broadcast-connector";

const schema = new Schema({ tickets: array(object({ title: string() })), language: string() });

const flush = () => new Promise((resolve) => setTimeout(resolve, 20));

const engines: SyncEngine[] = [];

const connect = (name?: string) => {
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

	it("joins the channel and resolves without delivering anything", async () => {
		const name = crypto.randomUUID();
		const channel = vi.spyOn(globalThis, "BroadcastChannel");
		const { delegate } = await open(name);

		expect(channel).toHaveBeenCalledExactlyOnceWith(name);
		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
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

	it("ignores messages it does not recognize", async () => {
		const name = crypto.randomUUID();
		const { delegate } = await open(name);

		for (const message of ["hello", { type: "unknown" }, { type: "entries", entries: null }]) post(name, message);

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

	it("leaves the channel on close without calling connectorDidClose", async () => {
		const name = crypto.randomUUID();
		const { connector, delegate } = await open(name);

		connector.close();
		post(name, { type: "entries", entries: { language: entry } });
		await flush();

		expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
		expect(delegate.connectorDidClose).not.toHaveBeenCalled();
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

	it("shares changes with stores on the same channel", async () => {
		const name = crypto.randomUUID();
		const first = connect(name);
		const second = connect(name);

		first.store.mutate((draft) => {
			draft.language = "cs";
			draft.tickets.push({ title: "First" });
		});

		await vi.waitFor(() => {
			expect(second.store.query((state) => state)).toStrictEqual({ tickets: [{ title: "First" }], language: "cs" });
		});
	});

	it("posts one message per batch", async () => {
		const { store, sync } = connect(crypto.randomUUID());
		const postMessage = vi.spyOn(BroadcastChannel.prototype, "postMessage");

		await vi.waitFor(() => expect(sync.connected).toBe(true));
		postMessage.mockClear();
		store.mutate((draft) => {
			draft.language = "cs";
			draft.tickets.push({ title: "First" });
		});
		await sync.flush();

		expect(postMessage).toHaveBeenCalledExactlyOnceWith({
			type: "entries",
			entries: {
				tickets: expect.objectContaining({ key: "tickets" }),
				language: expect.objectContaining({ data: "cs" }),
			},
		});
	});

	it("uses the default channel when no name is given", async () => {
		const first = connect();
		const second = connect("goodstate-default");

		first.store.mutate((draft) => {
			draft.language = "cs";
		});

		await vi.waitFor(() => {
			expect(second.store.query((state) => state).language).toBe("cs");
		});
	});

	it("stops sharing changes on dispose", async () => {
		const name = crypto.randomUUID();
		const first = connect(name);
		const second = connect(name);

		second.sync.dispose();
		first.store.mutate((draft) => {
			draft.language = "cs";
		});
		await flush();

		expect(second.store.query((state) => state).language).toBe("");
	});

	it("ignores messages it does not recognize", async () => {
		const name = crypto.randomUUID();
		const { store } = connect(name);
		const channel = new BroadcastChannel(name);

		for (const message of ["hello", { type: "unknown" }, { type: "entries", entries: null }]) {
			// oxlint-disable-next-line unicorn/require-post-message-target-origin broadcast channels take no target origin
			channel.postMessage(message);
		}

		await flush();
		channel.close();

		expect(store.query((state) => state)).toStrictEqual({ tickets: [], language: "" });
	});

	it("reports an entry that cannot be decoded and stays connected", async () => {
		const name = crypto.randomUUID();
		const { store, sync } = connect(name);
		const onError = vi.fn();
		const channel = new BroadcastChannel(name);

		sync.onError(onError);
		await vi.waitFor(() => expect(sync.connected).toBe(true));
		// oxlint-disable-next-line unicorn/require-post-message-target-origin broadcast channels take no target origin
		channel.postMessage({ type: "entries", entries: { language: {} } });

		await vi.waitFor(() => {
			expect(onError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: "EncodedEntityMalformedError" }));
		});
		channel.close();

		expect(sync.connected).toBe(true);
		expect(store.query((state) => state).language).toBe("");
	});
});
