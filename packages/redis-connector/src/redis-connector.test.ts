import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { ConnectorDelegate } from "@goodstate/sync-engine/connector";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MemoryRedis } from "../tests/memory-redis";
import { RedisMessageError } from "./errors/redis-message-error";
import type { RedisClient } from "./redis-client";
import { RedisConnector } from "./redis-connector";

const schema = new Schema({ tickets: array(object({ title: string() })), language: string() });

const engines: SyncEngine[] = [];

const connect = (client: RedisClient) => {
	const store = new Store(schema);
	const sync = new SyncEngine(store, new RedisConnector(client, "board"));
	const onError = vi.fn<(error: unknown) => void>();

	engines.push(sync);
	sync.onError(onError);
	sync.connect();

	return { store, sync, onError };
};

/** Sends every command to `redis`, except the ones `overrides` replaces. */
const withOverrides = (redis: MemoryRedis, overrides: Partial<RedisClient>): RedisClient => ({
	hgetall: (key) => redis.hgetall(key),
	hset: (key, values) => redis.hset(key, values),
	publish: (channel, message) => redis.publish(channel, message),
	subscribe: (channel) => redis.subscribe(channel),
	...overrides,
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const titles = (store: Store<typeof schema>) => store.query((state) => state.tickets.map((ticket) => ticket.title));

const addTicket = (store: Store<typeof schema>, title: string) =>
	store.mutate((draft) => {
		draft.tickets.push({ title });
	});

const setLanguage = (store: Store<typeof schema>, language: string) =>
	store.mutate((draft) => {
		draft.language = language;
	});

const stored = (redis: MemoryRedis, field: string): unknown => JSON.parse(redis.get("board", field) ?? "null");

const encodedLanguage = (language: string): string => {
	const source = new Store(schema);

	setLanguage(source, language);

	return JSON.stringify(source.encode().data.language);
};

const createDelegate = () => ({
	connectorDidReceive: vi.fn<ConnectorDelegate["connectorDidReceive"]>(),
	connectorDidReconnect: vi.fn<ConnectorDelegate["connectorDidReconnect"]>(),
	connectorDidFail: vi.fn<ConnectorDelegate["connectorDidFail"]>(),
	connectorDidClose: vi.fn<ConnectorDelegate["connectorDidClose"]>(),
});

describe("RedisConnector", () => {
	afterEach(() => {
		for (const engine of engines.splice(0)) engine.dispose();
	});

	describe("loading", () => {
		it("loads the stored state on connect", async () => {
			const redis = new MemoryRedis();

			redis.set("board", "language", encodedLanguage("cs"));

			const { store, sync } = connect(redis);

			await sync.ready();

			expect(store.query((state) => state.language)).toBe("cs");
		});

		it("subscribes before it reads, so a write published while the state loads arrives", async () => {
			const redis = new MemoryRedis();

			redis.set("board", "language", encodedLanguage("cs"));

			const written = encodedLanguage("de");
			const { store, sync } = connect(
				withOverrides(redis, {
					hgetall: async (key) => {
						const reply = await redis.hgetall(key);

						redis.set("board", "language", written);
						redis.deliver("board", `{"language":${written}}`);

						return reply;
					},
				}),
			);

			await sync.ready();

			expect(store.query((state) => state.language)).toBe("de");
		});

		it("delivers nothing when the engine closes before the stored state arrives", async () => {
			const redis = new MemoryRedis();
			const abortController = new AbortController();
			const connector = new RedisConnector(
				withOverrides(redis, {
					hgetall: async (key) => {
						abortController.abort();

						return redis.hgetall(key);
					},
				}),
				"board",
			);
			const delegate = createDelegate();

			redis.set("board", "language", encodedLanguage("cs"));
			connector.delegate = delegate;

			await connector.open(abortController.signal, ["language"]);

			expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
		});

		it("keeps a stored entry that isn't JSON instead of writing over it", async () => {
			const redis = new MemoryRedis();

			redis.set("board", "language", "{");

			const { store, sync, onError } = connect(redis);

			await expect(sync.ready()).rejects.toThrow("The sync engine disconnected");
			setLanguage(store, "cs");
			await settle();

			expect(redis.get("board", "language")).toBe("{");
			expect(redis.writes).toStrictEqual([]);
			expect(redis.subscribers("board")).toBe(0);
			expect(onError).toHaveBeenCalledExactlyOnceWith(expect.any(SyntaxError));
		});
	});

	describe("writing", () => {
		it("writes the roots of a change and publishes them", async () => {
			const redis = new MemoryRedis();
			const publish = vi.spyOn(redis, "publish");
			const { store, sync } = connect(redis);

			await sync.ready();
			await settle();
			redis.writes.length = 0;
			publish.mockClear();

			setLanguage(store, "cs");
			await settle();

			const language = JSON.stringify(store.encode().data.language);

			expect(redis.writes).toStrictEqual(["language"]);
			expect(redis.get("board", "language")).toBe(language);
			expect(publish).toHaveBeenCalledExactlyOnceWith("board", `{"language":${language}}`);
		});

		it("writes and publishes nothing for an empty batch", async () => {
			const redis = new MemoryRedis();
			const hset = vi.spyOn(redis, "hset");
			const publish = vi.spyOn(redis, "publish");

			await new RedisConnector(redis, "board").send({});

			expect(hset).not.toHaveBeenCalled();
			expect(publish).not.toHaveBeenCalled();
		});

		it("reports a failed write and writes the next change", async () => {
			const redis = new MemoryRedis();
			let failures = 1;
			const { store, sync, onError } = connect(
				withOverrides(redis, {
					hset: async (key, values) => {
						if (failures > 0) {
							failures -= 1;

							throw new Error("Redis is unreachable.");
						}

						return redis.hset(key, values);
					},
				}),
			);

			await sync.ready();
			await settle();

			expect(onError).toHaveBeenCalledExactlyOnceWith(new Error("Redis is unreachable."));

			setLanguage(store, "cs");
			await settle();

			expect(stored(redis, "language")).toStrictEqual(store.encode().data.language);
		});

		it("rejects a batch it wrote but couldn't publish", async () => {
			const redis = new MemoryRedis();
			const error = new Error("Redis is unreachable.");
			const connector = new RedisConnector(
				withOverrides(redis, {
					publish: async () => {
						throw error;
					},
				}),
				"board",
			);

			await expect(connector.send({ language: "cs" })).rejects.toBe(error);
			expect(redis.get("board", "language")).toBe('"cs"');
		});
	});

	describe("sharing between instances", () => {
		it("repairs a concurrent overwrite by writing the merged root back", async () => {
			const redis = new MemoryRedis();
			const first = connect(redis);
			const second = connect(redis);

			await Promise.all([first.sync.ready(), second.sync.ready()]);
			await settle();

			addTicket(first.store, "First");
			addTicket(second.store, "Second");
			await settle();

			for (const { store } of [first, second]) {
				expect(titles(store).toSorted()).toStrictEqual(["First", "Second"]);
			}

			expect(stored(redis, "tickets")).toStrictEqual(first.store.encode().data.tickets);
		});

		it("reports a message it can't read and stays connected", async () => {
			const redis = new MemoryRedis();
			const { sync, onError } = connect(redis);

			await sync.ready();
			redis.deliver("board", "[1]");

			expect(onError).toHaveBeenCalledExactlyOnceWith(expect.any(RedisMessageError));
			expect(sync.connected).toBe(true);
		});
	});

	describe("subscription", () => {
		it("disconnects when subscribing fails and subscribes again on retry", async () => {
			const redis = new MemoryRedis();
			const error = new Error("Unauthorized");

			redis.subscribeError = error;

			const { store, sync, onError } = connect(redis);

			await expect(sync.ready()).rejects.toThrow("The sync engine disconnected");
			expect(onError).toHaveBeenCalledExactlyOnceWith(error);
			expect(redis.writes).toStrictEqual([]);

			redis.subscribeError = undefined;
			sync.retry();
			await sync.ready();
			redis.deliver("board", { language: JSON.parse(encodedLanguage("cs")) });

			expect(store.query((state) => state.language)).toBe("cs");
		});

		it("disconnects when the subscription fails after it started", async () => {
			const redis = new MemoryRedis();
			const error = new Error("The stream broke.");
			const { sync, onError } = connect(redis);

			await sync.ready();
			redis.fail("board", error);
			await settle();

			expect(onError).toHaveBeenCalledExactlyOnceWith(error);
			expect(sync.disconnected).toBe(true);
			expect(redis.subscribers("board")).toBe(0);
		});

		it("catches up on retry with what other instances wrote while it was disconnected", async () => {
			const redis = new MemoryRedis();
			const first = connect(redis);
			const second = connect(redis);

			await Promise.all([first.sync.ready(), second.sync.ready()]);
			await settle();
			redis.fail("board", new Error("The stream broke."));
			await settle();

			first.sync.retry();
			await first.sync.ready();
			setLanguage(first.store, "cs");
			await settle();

			expect(second.store.query((state) => state.language)).not.toBe("cs");

			second.sync.retry();
			await second.sync.ready();

			expect(second.store.query((state) => state.language)).toBe("cs");
		});

		it("unsubscribes on close without reporting a closed connection", async () => {
			const redis = new MemoryRedis();
			const connector = new RedisConnector(redis, "board");
			const delegate = createDelegate();

			connector.delegate = delegate;
			await connector.open(new AbortController().signal, []);
			delegate.connectorDidReceive.mockClear();

			expect(redis.subscribers("board")).toBe(1);

			connector.close();
			redis.deliver("board", { language: "cs" });
			await settle();

			expect(redis.subscribers("board")).toBe(0);
			expect(delegate.connectorDidReceive).not.toHaveBeenCalled();
			expect(delegate.connectorDidClose).not.toHaveBeenCalled();
		});

		it("reports a failed unsubscribe without reporting a closed connection", async () => {
			const redis = new MemoryRedis();
			const subscription = redis.subscribe("board");
			const error = new Error("Redis is unreachable.");
			const connector = new RedisConnector(withOverrides(redis, { subscribe: () => subscription }), "board");
			const delegate = createDelegate();

			vi.spyOn(subscription, "unsubscribe").mockRejectedValueOnce(error);
			connector.delegate = delegate;
			await connector.open(new AbortController().signal, []);
			connector.close();
			await settle();

			expect(delegate.connectorDidFail).toHaveBeenCalledExactlyOnceWith(error);
			expect(delegate.connectorDidClose).not.toHaveBeenCalled();
		});
	});
});
