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

/** Delivers its initial state on open and records every batch it sends. */
class MemoryConnector implements Connector {
	public delegate?: ConnectorDelegate;
	public readonly open = vi.fn<Connector["open"]>(async () => this.deliver(this.initial));
	public readonly send = vi.fn<Connector["send"]>(async () => {});
	public readonly close = vi.fn<Connector["close"]>();
	private readonly initial: Entries;

	constructor(initial: Entries = {}) {
		this.initial = initial;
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
	const changes = new Observable<[Entries]>();
	const replica: Replica = {
		schema: { properties: { count: {}, enabled: {}, label: {} } },
		encode: () => ({ data }),
		merge: vi.fn<(entries: Entries) => void>(),
		onChange: (listener) => changes.subscribe(listener),
	};

	return { replica, change: (entries: Entries) => changes.notify(entries) };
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

		expect(store.query((state) => state).language).toBe("cs");
		expect(connector.send).toHaveBeenCalledWith(
			expect.objectContaining({ language: expect.objectContaining({ data: "cs" }) }),
		);
		expect(listener.mock.calls).toStrictEqual([["connecting"], ["connected"]]);
	});

	it("opens the connector with the schema roots, merges the initial state, then pushes every root in one batch", async () => {
		const connector = new MemoryConnector(encodedLanguage("cs"));
		const store = new Store(schema);

		createEngine(connector, store);
		await flush();

		expect(connector.open).toHaveBeenCalledExactlyOnceWith(expect.any(AbortSignal), ["tickets", "language"]);
		expect(store.query((state) => state).language).toBe("cs");
		expect(connector.send).toHaveBeenCalledExactlyOnceWith(store.encode().data);
	});

	it("merges the initial state in one change", async () => {
		const remote = new Store(schema);

		remote.mutate((draft) => {
			draft.language = "cs";
			draft.tickets.push({ title: "First" });
		});

		const store = new Store(schema);
		const onChange = vi.fn();

		store.onChange(onChange);
		createEngine(new MemoryConnector({ ...remote.encode().data }), store);
		await flush();

		expect(store.query((state) => state)).toStrictEqual({ tickets: [{ title: "First" }], language: "cs" });
		expect(onChange).toHaveBeenCalledOnce();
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

	it("never connects an engine disposed before startup", async () => {
		const connector = new MemoryConnector();
		const sync = createEngine(connector, new Store(schema), false);

		sync.dispose();
		sync.connect();
		await flush();

		expect(sync.disposed).toBe(true);
		expect(connector.open).not.toHaveBeenCalled();
		expect(connector.send).not.toHaveBeenCalled();
		expect(connector.close).not.toHaveBeenCalled();
	});

	it("pushes an edit even when an app change listener throws", async () => {
		const connector = new MemoryConnector();
		const store = new Store(schema);

		store.onChange(() => {
			throw new Error("ui bug");
		});
		createEngine(connector, store);
		await flush();
		connector.send.mockClear();

		expect(() =>
			store.mutate((draft) => {
				draft.language = "cs";
			}),
		).toThrow("ui bug");
		await flush();
		expect(connector.send).toHaveBeenCalledExactlyOnceWith({ language: expect.objectContaining({ data: "cs" }) });
	});

	it("pushes an edit made while the connector opens once it connects", async () => {
		const opening = deferred<void>();
		const connector = new MemoryConnector();
		const store = new Store(schema);

		connector.open.mockReturnValue(opening.promise);
		createEngine(connector, store);
		store.mutate((draft) => {
			draft.language = "cs";
		});

		expect(connector.send).not.toHaveBeenCalled();

		opening.resolve();
		await flush();

		expect(connector.send).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ language: expect.objectContaining({ data: "cs" }) }),
		);
	});

	it("sends one batch at a time and sends the latest change made while one is in flight", async () => {
		const pushing = deferred<void>();
		const connector = new MemoryConnector();
		const store = new Store(schema);

		createEngine(connector, store);
		await flush();
		connector.send.mockClear();
		connector.send.mockReturnValueOnce(pushing.promise);

		for (const language of ["cs", "en", "de"]) {
			store.mutate((draft) => {
				draft.language = language;
			});
			await flush();
		}

		expect(connector.send.mock.calls).toStrictEqual([[{ language: expect.objectContaining({ data: "cs" }) }]]);

		pushing.resolve();
		await flush();

		expect(connector.send.mock.calls).toStrictEqual([
			[{ language: expect.objectContaining({ data: "cs" }) }],
			[{ language: expect.objectContaining({ data: "de" }) }],
		]);
	});

	it("pushes a commit that changes two roots as one batch", async () => {
		const connector = new MemoryConnector();
		const store = new Store(schema);

		createEngine(connector, store);
		await flush();
		connector.send.mockClear();
		store.mutate((draft) => {
			draft.language = "cs";
			draft.tickets.push({ title: "First" });
		});
		await flush();

		expect(connector.send).toHaveBeenCalledExactlyOnceWith({
			tickets: expect.objectContaining({ key: "tickets" }),
			language: expect.objectContaining({ data: "cs" }),
		});
	});

	it("reports a rejected batch once and resends its roots with the next change", async () => {
		const connector = new MemoryConnector();
		const error = new Error("write failed");
		const store = new Store(schema);
		const sync = createEngine(connector, store);
		const onError = vi.fn();

		await flush();
		connector.send.mockClear();
		sync.onError(onError);
		connector.send.mockRejectedValueOnce(error);
		store.mutate((draft) => {
			draft.language = "cs";
			draft.tickets.push({ title: "First" });
		});
		await flush();

		expect(onError).toHaveBeenCalledExactlyOnceWith(error);

		store.mutate((draft) => {
			draft.language = "en";
		});
		await flush();

		expect(connector.send).toHaveBeenCalledTimes(2);
		expect(connector.send).toHaveBeenNthCalledWith(2, {
			tickets: expect.objectContaining({ key: "tickets" }),
			language: expect.objectContaining({ data: "en" }),
		});
		expect(connector.close).not.toHaveBeenCalled();
		expect(sync.connected).toBe(true);
	});

	it("reports a send that throws without throwing into the store", async () => {
		const connector = new MemoryConnector();
		const error = new Error("write failed");
		const store = new Store(schema);
		const sync = createEngine(connector, store);
		const onError = vi.fn();

		await flush();
		sync.onError(onError);
		connector.send.mockImplementationOnce(() => {
			throw error;
		});

		expect(() =>
			store.mutate((draft) => {
				draft.language = "cs";
			}),
		).not.toThrow();
		await flush();
		expect(onError).toHaveBeenCalledExactlyOnceWith(error);
	});

	it("merges a received batch and pushes it back when it changes the store", async () => {
		const connector = new MemoryConnector();
		const store = new Store(schema);

		createEngine(connector, store);
		await flush();
		connector.deliver(encodedLanguage("de"));
		await flush();

		expect(store.query((state) => state.language)).toBe("de");
		expect(connector.send).toHaveBeenLastCalledWith({ language: expect.objectContaining({ data: "de" }) });
	});

	it("merges only the received roots", async () => {
		const store = new Store(schema);
		const connector = new MemoryConnector();

		createEngine(connector, store);
		await flush();
		store.mutate((draft) => {
			draft.tickets.push({ title: "First" });
		});
		connector.deliver(encodedLanguage("cs"));

		expect(store.query((state) => state)).toStrictEqual({ tickets: [{ title: "First" }], language: "cs" });
	});

	it("reports a received batch that can't be decoded and stays connected", async () => {
		const connector = new MemoryConnector();
		const store = new Store(schema);
		const sync = createEngine(connector, store);
		const onError = vi.fn();

		sync.onError(onError);
		await sync.ready();

		expect(() => connector.deliver({ language: {} })).not.toThrow();
		expect(onError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: "EncodedEntityMalformedError" }));
		expect(sync.connected).toBe(true);
		expect(store.query((state) => state.language)).toBe("");
	});

	it("reports an initial state that can't be decoded and still connects", async () => {
		const sync = createEngine(new MemoryConnector({ language: {} }), new Store(schema), false);
		const onError = vi.fn();

		sync.onError(onError);
		sync.connect();
		await sync.ready();

		expect(onError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: "EncodedEntityMalformedError" }));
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

	it("reports a rejected push after a reconnect", async () => {
		const connector = new MemoryConnector();
		const error = new Error("write failed");
		const sync = createEngine(connector);
		const onError = vi.fn();

		await sync.ready();
		sync.onError(onError);
		connector.send.mockRejectedValueOnce(error);
		connector.reconnect();
		await flush();

		expect(onError).toHaveBeenCalledExactlyOnceWith(error);
	});

	it("queues the full state behind an in-flight batch when the connector reconnects", async () => {
		const pushing = deferred<void>();
		const connector = new MemoryConnector();
		const store = new Store(schema);

		createEngine(connector, store);
		await flush();
		connector.send.mockClear();
		connector.send.mockReturnValueOnce(pushing.promise);
		store.mutate((draft) => {
			draft.language = "cs";
		});
		await flush();
		connector.reconnect();
		await flush();

		expect(connector.send).toHaveBeenCalledOnce();

		pushing.resolve();
		await flush();

		expect(connector.send).toHaveBeenCalledTimes(2);
		expect(connector.send).toHaveBeenLastCalledWith(store.encode().data);
	});

	it.each([
		["rejects", (pushing: ReturnType<typeof deferred<void>>) => pushing.reject(new Error("write failed"))],
		["resolves", (pushing: ReturnType<typeof deferred<void>>) => pushing.resolve()],
	])("sends the new connection's full push after an old in-flight batch %s", async (_outcome, settlePushing) => {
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

		settlePushing(pushing);
		await flush();

		expect(connector.send).toHaveBeenCalledTimes(2);
		expect(connector.send).toHaveBeenLastCalledWith(store.encode().data);
		expect(sync.connected).toBe(true);
	});

	it("drops pending roots and doesn't report a batch that fails after the connection closes", async () => {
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

	it("stops pushing and closes the connector on dispose", async () => {
		const connector = new MemoryConnector();
		const store = new Store(schema);
		const sync = createEngine(connector, store);

		await flush();
		connector.send.mockClear();
		sync.dispose();
		store.mutate((draft) => {
			draft.language = "cs";
		});

		expect(connector.send).not.toHaveBeenCalled();
		expect(connector.close).toHaveBeenCalledOnce();
	});

	it("disposing while the connector opens never pushes", async () => {
		const opening = deferred<void>();
		const connector = new MemoryConnector();

		connector.open.mockReturnValue(opening.promise);

		const sync = createEngine(connector);

		sync.dispose();
		opening.resolve();
		await flush();

		expect(connector.send).not.toHaveBeenCalled();
		expect(connector.close).toHaveBeenCalledOnce();
	});

	it("ignores entries delivered after it is disposed", async () => {
		const opening = deferred<void>();
		const connector = new MemoryConnector();
		const store = new Store(schema);

		connector.open.mockReturnValue(opening.promise);

		const sync = createEngine(connector, store);

		sync.dispose();
		connector.deliver(encodedLanguage("cs"));
		opening.resolve();
		await flush();

		expect(store.query((state) => state.language)).toBe("");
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

		it("reads lazily encoded changes before pushing them", async () => {
			const connector = new MemoryConnector();
			const { replica, change } = replicaMock();
			const changes = {};
			let label = "first";

			Object.defineProperty(changes, "label", { enumerable: true, get: () => label });
			createEngine(connector, replica);
			await flush();
			connector.send.mockClear();
			change(changes);
			label = "second";
			await flush();

			expect(connector.send).toHaveBeenCalledExactlyOnceWith({ label: "first" });
		});

		it("merges falsy initial entries in one batch", async () => {
			const { replica } = replicaMock();

			createEngine(new MemoryConnector({ count: 0, enabled: false }), replica);
			await flush();

			expect(vi.mocked(replica.merge).mock.calls).toStrictEqual([[{ count: 0, enabled: false }]]);
		});

		it("merges nothing when the initial state is empty", async () => {
			const { replica } = replicaMock();

			createEngine(new MemoryConnector(), replica);
			await flush();

			expect(replica.merge).not.toHaveBeenCalled();
		});

		it("merges the received entries the schema declares in one batch", async () => {
			const { replica } = replicaMock();
			const connector = new MemoryConnector();

			createEngine(connector, replica);
			await flush();
			connector.deliver({ count: 3, unknown: 1, constructor: 2, label: "x" });

			expect(vi.mocked(replica.merge).mock.calls).toStrictEqual([[{ count: 3, label: "x" }]]);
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

		it("resolves when nothing is pending", async () => {
			const sync = createEngine();

			await flush();

			await expect(sync.flush()).resolves.toBeUndefined();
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

		it("rejects with the error of a send that throws", async () => {
			const connector = new MemoryConnector();
			const error = new Error("write failed");
			const store = new Store(schema);
			const sync = createEngine(connector, store);

			await flush();
			connector.send.mockImplementationOnce(() => {
				throw error;
			});
			setLanguage(store, "cs");

			await expect(sync.flush()).rejects.toBe(error);
		});

		it("rejects when the engine is disposed before pending roots are delivered", async () => {
			const sending = deferred<void>();
			const connector = new MemoryConnector();
			const store = new Store(schema);
			const sync = createEngine(connector, store);

			await flush();
			connector.send.mockReturnValueOnce(sending.promise);
			setLanguage(store, "cs");
			await flush();
			setLanguage(store, "en");

			const flushed = sync.flush();

			sync.dispose();
			sending.resolve();

			await expect(flushed).rejects.toThrow(SyncEngineNotConnectedError);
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

		it("rejects while the engine isn't connected", async () => {
			const connector = new MemoryConnector();
			const sync = createEngine(connector);

			await expect(sync.flush()).rejects.toThrow(SyncEngineNotConnectedError);

			await flush();
			connector.end();

			await expect(sync.flush()).rejects.toThrow(SyncEngineNotConnectedError);
		});
	});

	describe("ready", () => {
		it("resolves once the initial state is merged", async () => {
			const store = new Store(schema);
			const sync = createEngine(new MemoryConnector(encodedLanguage("cs")), store, false);

			sync.connect();
			await sync.ready();

			expect(store.query((state) => state).language).toBe("cs");
		});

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

		it("waits for the connection a retry starts", async () => {
			const opening = deferred<void>();
			const connector = new MemoryConnector();
			const sync = createEngine(connector);
			const onReady = vi.fn();

			await flush();
			connector.end();
			connector.open.mockReturnValueOnce(opening.promise);
			sync.retry();
			void sync.ready().then(onReady);
			await flush();

			expect(onReady).not.toHaveBeenCalled();

			opening.resolve();
			await flush();

			expect(onReady).toHaveBeenCalledOnce();
		});

		it("rejects when open fails and reports the error", async () => {
			const connector = new MemoryConnector();
			const error = new Error("blocked");
			const sync = createEngine(connector, new Store(schema), false);
			const onError = vi.fn();

			connector.open.mockRejectedValueOnce(error);
			sync.onError(onError);
			sync.connect();

			await expect(sync.ready()).rejects.toThrow("The sync engine disconnected");
			expect(onError).toHaveBeenCalledExactlyOnceWith(error);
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

		it("resolves after a retry connects a failed engine", async () => {
			const connector = new MemoryConnector();
			const sync = createEngine(connector, new Store(schema), false);

			connector.open.mockRejectedValueOnce(new Error("blocked"));
			sync.onError(() => {});
			sync.connect();
			await flush();
			sync.retry();

			await expect(sync.ready()).resolves.toBeUndefined();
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

		it("rejects with the reason when the signal aborts", async () => {
			const opening = deferred<void>();
			const connector = new MemoryConnector();
			const controller = new AbortController();
			const reason = new Error("timed out");

			connector.open.mockReturnValueOnce(opening.promise);

			const sync = createEngine(connector);
			const ready = sync.ready({ signal: controller.signal });

			controller.abort(reason);

			await expect(ready).rejects.toBe(reason);
		});

		it("rejects with the reason of an aborted signal", async () => {
			const sync = createEngine();
			const reason = new Error("timed out");

			await flush();

			await expect(sync.ready({ signal: AbortSignal.abort(reason) })).rejects.toBe(reason);
		});
	});
});
