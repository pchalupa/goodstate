import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { Observable } from "@goodstate/observable/observable";
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { Time } from "@goodstate/time";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Entries, Connector, ConnectorDelegate } from "./connector";
import { SyncEngineNotConnectedError } from "./errors/sync-engine-not-connected-error";
import type { Replica } from "./replica";
import { SyncEngine } from "./sync-engine";

const schema = new Schema({ tickets: array(object({ title: string() })), language: string() });

/** Connector that delivers its initial state on open and records every batch it sends. */
class MemoryConnector implements Connector {
	public delegate?: ConnectorDelegate;

	readonly #initial: Entries;

	public readonly open = vi.fn<Connector["open"]>(async () => this.deliver(this.#initial));
	public readonly send = vi.fn<Connector["send"]>(async () => {});
	public readonly close = vi.fn<Connector["close"]>();

	constructor(initial: Entries = {}) {
		this.#initial = initial;
	}

	public deliver(entries: Entries): void {
		this.delegate?.connectorDidReceive(entries);
	}

	public reconnect(): void {
		this.delegate?.connectorDidReconnect();
	}

	public fail(error: unknown): void {
		this.delegate?.connectorDidFail(error);
	}

	public end(): void {
		this.delegate?.connectorDidClose();
	}
}

const engines: SyncEngine[] = [];

const createEngine = (connector = new MemoryConnector(), replica: Replica = new Store(schema), connect = true) => {
	const sync = new SyncEngine(replica, connector);

	engines.push(sync);

	if (connect) sync.connect();

	return sync;
};

const encodedLanguage = (language: string): Entries => ({
	language: new LWWRegister(language, "language", Time.now()).encode(),
});

const flush = () => new Promise((resolve) => setTimeout(resolve));

const replicaMock = (data: Record<string, unknown> = {}) => {
	const changeObservable = new Observable<[roots: readonly string[]]>();
	const replica: Replica = {
		schema: { properties: { count: {}, enabled: {}, label: {} } },
		encode: (roots) => ({ data: Object.fromEntries(Object.entries(data).filter(([name]) => roots.includes(name))) }),
		merge: vi.fn<(entries: Entries) => void>(),
		onChange: (listener) => changeObservable.subscribe(listener),
	};
	const change = (entries: Entries) => {
		Object.assign(data, entries);
		changeObservable.notify(Object.keys(entries));
	};

	return { replica, change };
};

const deferred = <T>() => {
	let resolve: (value: T) => void = () => {};
	let reject: (reason: unknown) => void = () => {};
	const promise = new Promise<T>((onResolve, onReject) => {
		resolve = onResolve;
		reject = onReject;
	});

	return { promise, resolve, reject };
};

describe("SyncEngine", () => {
	afterEach(() => {
		for (const engine of engines.splice(0)) {
			engine.dispose();
		}
	});

	it("waits for connect before merging the initial state and pushing", async () => {
		const connector = new MemoryConnector(encodedLanguage("cs"));
		const store = new Store(schema);
		const sync = createEngine(connector, store, false);
		const listener = vi.fn();

		sync.onStateChange(listener);
		await flush();

		expect(sync.idle).toBe(true);
		expect(store.query((state) => state).language).toBe("");
		expect(connector.open).not.toHaveBeenCalled();
		expect(connector.send).not.toHaveBeenCalled();

		sync.connect();

		expect(sync.connecting).toBe(true);
		expect(listener.mock.calls).toStrictEqual([["connecting"]]);

		await flush();

		expect(connector.open).toHaveBeenCalledExactlyOnceWith(expect.any(AbortSignal), ["tickets", "language"]);
		expect(store.query((state) => state).language).toBe("cs");
		expect(connector.send).toHaveBeenCalledExactlyOnceWith(store.encode().data);
		expect(listener.mock.calls).toStrictEqual([["connecting"], ["connected"]]);
	});

	it("flags only the state it is in", async () => {
		const connector = new MemoryConnector();
		const sync = createEngine(connector, new Store(schema), false);
		const flags = { idle: false, connecting: false, connected: false, disconnected: false, disposed: false };

		expect(sync).toMatchObject({ ...flags, state: "idle", idle: true });

		sync.connect();

		expect(sync).toMatchObject({ ...flags, state: "connecting", connecting: true });

		await sync.ready();

		expect(sync).toMatchObject({ ...flags, state: "connected", connected: true });

		connector.end();

		expect(sync).toMatchObject({ ...flags, state: "disconnected", disconnected: true });

		sync.dispose();

		expect(sync).toMatchObject({ ...flags, state: "disposed", disposed: true });
	});

	it("reports a failed open, closes the connector and connects on retry", async () => {
		const connector = new MemoryConnector();
		const error = new Error("blocked");
		const sync = createEngine(connector, new Store(schema), false);
		const onError = vi.fn();
		const onStateChange = vi.fn();

		connector.open.mockRejectedValueOnce(error);
		sync.onError(onError);
		sync.onStateChange(onStateChange);
		sync.connect();
		await flush();

		expect(onError).toHaveBeenCalledExactlyOnceWith(error);
		expect(onStateChange.mock.calls).toStrictEqual([["connecting"], ["disconnected"]]);
		expect(connector.close).toHaveBeenCalledOnce();
		expect(connector.send).not.toHaveBeenCalled();

		sync.retry();
		await flush();

		expect(sync.connected).toBe(true);
	});

	it("reports received batches that can't be decoded, including the initial state, and stays connected", async () => {
		const connector = new MemoryConnector({ language: {} });
		const store = new Store(schema);
		const sync = createEngine(connector, store, false);
		const onError = vi.fn();

		sync.onError(onError);
		sync.connect();
		await sync.ready();

		expect(onError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: "EncodedEntityMalformedError" }));
		expect(() => connector.deliver({ language: {} })).not.toThrow();
		expect(onError).toHaveBeenCalledTimes(2);
		expect(onError).toHaveBeenLastCalledWith(expect.objectContaining({ name: "EncodedEntityMalformedError" }));
		expect(sync.connected).toBe(true);
		expect(store.query((state) => state.language)).toBe("");
	});

	it("pushes the full state again when the connector reconnects", async () => {
		const connector = new MemoryConnector();
		const store = new Store(schema);
		const sync = createEngine(connector, store);

		await sync.ready();
		store.mutate((draft) => {
			draft.language = "cs";
		});
		await flush();
		connector.send.mockClear();
		connector.reconnect();
		await flush();

		expect(connector.send).toHaveBeenCalledExactlyOnceWith(store.encode().data);
	});

	it("sends the new connection's full push after an old in-flight batch rejects", async () => {
		const pushing = deferred<void>();
		const connector = new MemoryConnector();
		const store = new Store(schema);
		const sync = createEngine(connector, store);

		await flush();
		connector.send.mockClear();
		connector.send.mockReturnValueOnce(pushing.promise);
		store.mutate((draft) => {
			draft.language = "cs";
		});
		await flush();
		sync.reconnect();
		await flush();

		expect(connector.send).toHaveBeenCalledOnce();

		pushing.reject(new Error("write failed"));
		await flush();

		expect(connector.send).toHaveBeenCalledTimes(2);
		expect(connector.send).toHaveBeenLastCalledWith(store.encode().data);
		expect(sync.connected).toBe(true);
	});

	it("sends no pending roots and doesn't report a batch that fails after the connection closes", async () => {
		const pushing = deferred<void>();
		const connector = new MemoryConnector();
		const store = new Store(schema);
		const sync = createEngine(connector, store);
		const onError = vi.fn();

		await flush();
		sync.onError(onError);
		connector.send.mockClear();
		connector.send.mockReturnValueOnce(pushing.promise);
		store.mutate((draft) => {
			draft.language = "cs";
		});
		await flush();
		store.mutate((draft) => {
			draft.language = "en";
		});
		sync.dispose();
		pushing.reject(new Error("write failed"));
		await flush();

		expect(connector.send).toHaveBeenCalledExactlyOnceWith({ language: expect.objectContaining({ data: "cs" }) });
		expect(onError).not.toHaveBeenCalled();
	});

	it("pushes nothing for a reconnect before it connects", async () => {
		const opening = deferred<void>();
		const connector = new MemoryConnector();

		connector.open.mockReturnValueOnce(opening.promise);
		createEngine(connector);
		connector.reconnect();
		opening.resolve();
		await flush();

		expect(connector.send).toHaveBeenCalledOnce();
	});

	it("reports a connector failure and stays connected", async () => {
		const connector = new MemoryConnector();
		const sync = createEngine(connector);
		const onError = vi.fn();
		const error = new Error("Reconnect failed");

		sync.onError(onError);
		await sync.ready();
		connector.fail(error);

		expect(onError).toHaveBeenCalledExactlyOnceWith(error);
		expect(sync.connected).toBe(true);
	});

	it("aborts a connection's signal before it closes the connector", async () => {
		const connector = new MemoryConnector();
		const sync = createEngine(connector);
		const aborted = vi.fn();

		await sync.ready();

		const [signal] = connector.open.mock.calls[0];

		signal.addEventListener("abort", aborted);
		sync.dispose();

		expect(connector.close).toHaveBeenCalledAfter(aborted);
	});

	it("disposing while the connector opens closes it and never merges or pushes", async () => {
		const opening = deferred<void>();
		const connector = new MemoryConnector();
		const store = new Store(schema);

		connector.open.mockReturnValue(opening.promise);

		const sync = createEngine(connector, store);

		sync.dispose();
		connector.deliver(encodedLanguage("cs"));
		opening.resolve();
		await flush();

		expect(connector.close).toHaveBeenCalledOnce();
		expect(store.query((state) => state.language)).toBe("");
		expect(connector.send).not.toHaveBeenCalled();
	});

	describe("closing", () => {
		it("disconnects when the connector closes, stops pushing and reports nothing", async () => {
			const connector = new MemoryConnector();
			const onError = vi.fn();
			const store = new Store(schema);
			const sync = createEngine(connector, store);

			await flush();
			connector.send.mockClear();
			sync.onError(onError);
			connector.end();
			connector.end();

			expect(sync.state).toBe("disconnected");
			expect(onError).not.toHaveBeenCalled();
			expect(connector.close).toHaveBeenCalledOnce();

			store.mutate((draft) => {
				draft.language = "cs";
			});
			await flush();

			expect(connector.send).not.toHaveBeenCalled();
			expect(connector.open).toHaveBeenCalledOnce();
		});

		it("stops listening to the replica when the connector closes", async () => {
			const connector = new MemoryConnector();
			const unsubscribe = vi.fn();

			createEngine(connector, { ...replicaMock().replica, onChange: () => unsubscribe });
			await flush();

			expect(unsubscribe).not.toHaveBeenCalled();

			connector.end();

			expect(unsubscribe).toHaveBeenCalledOnce();
		});

		it("treats a connector that closes while opening as a failed attempt", async () => {
			const opening = deferred<void>();
			const connector = new MemoryConnector();
			const onError = vi.fn();

			connector.open.mockReturnValueOnce(opening.promise);

			const sync = createEngine(connector);

			sync.onError(onError);
			connector.end();

			expect(connector.close).toHaveBeenCalledOnce();

			opening.reject(new Error("aborted"));
			await flush();

			expect(sync.state).toBe("disconnected");
			expect(onError).not.toHaveBeenCalled();
			expect(connector.send).not.toHaveBeenCalled();
		});

		it("opens the connector again on retry and pushes the full state", async () => {
			const connector = new MemoryConnector();
			const store = new Store(schema);
			const sync = createEngine(connector, store);

			await flush();
			connector.end();
			store.mutate((draft) => {
				draft.language = "cs";
			});
			connector.send.mockClear();
			sync.retry();
			await flush();

			expect(connector.open).toHaveBeenCalledTimes(2);
			expect(connector.send).toHaveBeenCalledExactlyOnceWith(store.encode().data);

			connector.send.mockClear();
			store.mutate((draft) => {
				draft.language = "en";
			});
			await flush();

			expect(connector.send).toHaveBeenCalledExactlyOnceWith({ language: expect.objectContaining({ data: "en" }) });
		});
	});

	describe("reconnect", () => {
		it("replaces a connected engine's connection, merges the initial state and pushes the full state", async () => {
			const connector = new MemoryConnector();
			const store = new Store(schema);
			const sync = createEngine(connector, store);
			const listener = vi.fn();

			await sync.ready();
			sync.onStateChange(listener);
			connector.send.mockClear();
			connector.open.mockImplementationOnce(async () => connector.deliver(encodedLanguage("cs")));
			sync.reconnect();
			await flush();

			expect(listener.mock.calls).toStrictEqual([["connecting"], ["connected"]]);
			expect(connector.close).toHaveBeenCalledOnce();
			expect(connector.open).toHaveBeenCalledTimes(2);
			expect(store.query((state) => state.language)).toBe("cs");
			expect(connector.send).toHaveBeenCalledExactlyOnceWith(store.encode().data);
		});

		it("connects a disconnected engine again", async () => {
			const connector = new MemoryConnector();
			const sync = createEngine(connector);

			await sync.ready();
			connector.end();
			sync.reconnect();
			await sync.ready();

			expect(connector.open).toHaveBeenCalledTimes(2);
		});

		it("does nothing while the engine is idle, connecting or disposed", async () => {
			const opening = deferred<void>();
			const connector = new MemoryConnector();
			const sync = createEngine(connector, new Store(schema), false);

			sync.reconnect();

			expect(sync.idle).toBe(true);

			connector.open.mockReturnValueOnce(opening.promise);
			sync.connect();
			sync.reconnect();
			opening.resolve();
			await flush();

			expect(connector.open).toHaveBeenCalledOnce();
			expect(sync.connected).toBe(true);

			sync.dispose();
			sync.reconnect();

			expect(sync.disposed).toBe(true);
			expect(connector.open).toHaveBeenCalledOnce();
		});
	});

	describe("replicas", () => {
		it("pushes the encoded state as one batch, then each change as one batch", async () => {
			const connector = new MemoryConnector();
			const { replica, change } = replicaMock({ count: 1, enabled: true });

			createEngine(connector, replica);
			await flush();

			expect(connector.send.mock.calls).toStrictEqual([[{ count: 1, enabled: true }]]);

			connector.send.mockClear();
			change({ label: "", count: 2 });
			await flush();

			expect(connector.send).toHaveBeenCalledExactlyOnceWith({ label: "", count: 2 });
		});

		it("encodes roots that changed behind a batch in flight once, as they are when it sends them", async () => {
			const sending = deferred<void>();
			const connector = new MemoryConnector();
			const { replica, change } = replicaMock();
			const encode = vi.spyOn(replica, "encode");

			createEngine(connector, replica);
			await flush();
			connector.send.mockClear();
			connector.send.mockReturnValueOnce(sending.promise);
			change({ label: "first" });
			await flush();
			encode.mockClear();
			change({ label: "second" });
			change({ label: "third", count: 1 });
			sending.resolve();
			await flush();

			expect(connector.send.mock.calls).toStrictEqual([[{ label: "first" }], [{ label: "third", count: 1 }]]);
			expect(encode).toHaveBeenCalledOnce();
		});

		it("merges the received entries the schema declares, falsy ones included, in one batch", async () => {
			const { replica } = replicaMock();
			const connector = new MemoryConnector();

			createEngine(connector, replica);
			await flush();
			connector.deliver({ count: 0, unknown: 1, constructor: 2, enabled: false });

			expect(vi.mocked(replica.merge).mock.calls).toStrictEqual([[{ count: 0, enabled: false }]]);
		});

		it("merges nothing when no received entry is declared", async () => {
			const { replica } = replicaMock();
			const connector = new MemoryConnector();

			createEngine(connector, replica);
			await flush();
			connector.deliver({ unknown: 1 });

			expect(replica.merge).not.toHaveBeenCalled();
		});
	});

	describe("flush", () => {
		const setLanguage = (store: Store<typeof schema>, language: string) =>
			store.mutate((draft) => {
				draft.language = language;
			});

		it("resolves once every pending batch is delivered", async () => {
			const first = deferred<void>();
			const second = deferred<void>();
			const connector = new MemoryConnector();
			const store = new Store(schema);
			const sync = createEngine(connector, store);
			const onFlushed = vi.fn();

			await flush();
			connector.send.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
			setLanguage(store, "cs");
			await flush();
			setLanguage(store, "en");
			void sync.flush().then(onFlushed);
			first.resolve();
			await flush();

			expect(onFlushed).not.toHaveBeenCalled();

			second.resolve();
			await flush();

			expect(onFlushed).toHaveBeenCalledOnce();
		});

		it("resends roots that failed before it was called", async () => {
			const connector = new MemoryConnector();
			const store = new Store(schema);
			const sync = createEngine(connector, store);

			await flush();
			connector.send.mockRejectedValueOnce(new Error("write failed"));
			setLanguage(store, "cs");
			await flush();

			await expect(sync.flush()).resolves.toBeUndefined();
			expect(connector.send.mock.calls.slice(1)).toStrictEqual([
				[{ language: expect.objectContaining({ data: "cs" }) }],
				[{ language: expect.objectContaining({ data: "cs" }) }],
			]);
		});

		it("rejects with a pending batch's failure, which also goes to onError", async () => {
			const sending = deferred<void>();
			const connector = new MemoryConnector();
			const error = new Error("write failed");
			const store = new Store(schema);
			const sync = createEngine(connector, store);
			const onError = vi.fn();

			await flush();
			sync.onError(onError);
			connector.send.mockReturnValueOnce(sending.promise);
			setLanguage(store, "cs");

			const flushed = sync.flush();

			sending.reject(error);

			await expect(flushed).rejects.toBe(error);
			expect(onError).toHaveBeenCalledExactlyOnceWith(error);
		});

		it("rejects when a reconnect replaces the connection before pending roots are delivered", async () => {
			const sending = deferred<void>();
			const opening = deferred<void>();
			const connector = new MemoryConnector();
			const store = new Store(schema);
			const sync = createEngine(connector, store);

			await flush();
			connector.send.mockReturnValueOnce(sending.promise);
			connector.open.mockReturnValueOnce(opening.promise);
			setLanguage(store, "cs");
			await flush();
			setLanguage(store, "en");

			const flushed = sync.flush();

			sync.reconnect();
			sending.resolve();

			await expect(flushed).rejects.toThrow(SyncEngineNotConnectedError);

			opening.resolve();
			await flush();

			expect(connector.send).toHaveBeenLastCalledWith(store.encode().data);
		});

		it("rejects when the engine reconnects before the changes go out", async () => {
			const connector = new MemoryConnector();
			const store = new Store(schema);
			const sync = createEngine(connector, store);

			await flush();
			setLanguage(store, "cs");

			const flushed = sync.flush();

			sync.reconnect();

			await expect(flushed).rejects.toThrow(SyncEngineNotConnectedError);
			await flush();

			expect(connector.send).toHaveBeenLastCalledWith(store.encode().data);
		});

		it("rejects without sending when the connection closes and the batch before it fails", async () => {
			const sending = deferred<void>();
			const connector = new MemoryConnector();
			const store = new Store(schema);
			const sync = createEngine(connector, store);

			await flush();
			connector.send.mockClear();
			connector.send.mockReturnValueOnce(sending.promise);
			setLanguage(store, "cs");
			await flush();

			const flushed = sync.flush();

			connector.end();
			sending.reject(new Error("write failed"));

			await expect(flushed).rejects.toThrow(SyncEngineNotConnectedError);
			expect(connector.send).toHaveBeenCalledOnce();
		});

		it("resends a failed batch even though an error listener threw", async () => {
			const connector = new MemoryConnector();
			const store = new Store(schema);
			const sync = createEngine(connector, store);

			await flush();
			sync.onError(() => {
				throw new Error("ui bug");
			});
			connector.send.mockClear();
			connector.send.mockRejectedValueOnce(new Error("write failed"));
			setLanguage(store, "cs");
			await flush();
			await sync.flush();

			expect(connector.send.mock.calls).toStrictEqual([
				[{ language: expect.objectContaining({ data: "cs" }) }],
				[{ language: expect.objectContaining({ data: "cs" }) }],
			]);
		});

		it("rejects while the engine isn't connected", async () => {
			const sync = createEngine();

			await expect(sync.flush()).rejects.toThrow(SyncEngineNotConnectedError);
		});
	});

	describe("ready", () => {
		it("resolves for a connected engine", async () => {
			const sync = createEngine();

			await flush();

			await expect(sync.ready()).resolves.toBeUndefined();
		});

		it("waits for an idle engine to connect", async () => {
			const sync = createEngine(new MemoryConnector(), new Store(schema), false);
			const ready = sync.ready();

			await flush();
			sync.connect();

			await expect(ready).resolves.toBeUndefined();
		});

		it("rejects for a disconnected engine", async () => {
			const connector = new MemoryConnector();
			const sync = createEngine(connector);

			await flush();
			connector.end();

			await expect(sync.ready()).rejects.toThrow("The sync engine disconnected");
		});

		it("rejects when the connector closes while connecting", async () => {
			const opening = deferred<void>();
			const connector = new MemoryConnector();

			connector.open.mockReturnValueOnce(opening.promise);

			const sync = createEngine(connector);
			const ready = sync.ready();

			connector.end();

			await expect(ready).rejects.toThrow("The sync engine disconnected");
		});

		it("rejects when the engine is disposed while connecting", async () => {
			const opening = deferred<void>();
			const connector = new MemoryConnector();

			connector.open.mockReturnValueOnce(opening.promise);

			const sync = createEngine(connector);
			const ready = sync.ready();

			sync.dispose();

			await expect(ready).rejects.toMatchObject({ name: "AbortError" });
		});

		it("rejects for a disposed engine", async () => {
			const sync = createEngine();

			await flush();
			sync.dispose();

			await expect(sync.ready()).rejects.toMatchObject({ name: "AbortError" });
		});

		it("rejects with the reason when the signal aborts, which leaves the engine connecting", async () => {
			const opening = deferred<void>();
			const connector = new MemoryConnector();
			const controller = new AbortController();
			const reason = new Error("timed out");

			connector.open.mockReturnValueOnce(opening.promise);

			const sync = createEngine(connector);
			const ready = sync.ready({ signal: controller.signal });

			controller.abort(reason);

			await expect(ready).rejects.toBe(reason);

			opening.resolve();
			await flush();

			expect(sync.connected).toBe(true);
		});

		it("rejects with the reason of an aborted signal", async () => {
			const sync = createEngine();
			const reason = new Error("timed out");

			await flush();

			await expect(sync.ready({ signal: AbortSignal.abort(reason) })).rejects.toBe(reason);
		});
	});
});
