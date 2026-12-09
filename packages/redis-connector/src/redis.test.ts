import { describe, expect, it, vi } from "vitest";

import { MemoryRedis } from "../tests/memory-redis";
import { RedisMessageError } from "./errors/redis-message-error";
import { RedisReplyError } from "./errors/redis-reply-error";
import { Redis, type RedisDelegate } from "./redis";
import type { RedisClient } from "./redis-client";

/** Sends every command to `client`, except the ones `overrides` replaces. */
const withOverrides = (client: MemoryRedis, overrides: Partial<RedisClient>): RedisClient => ({
	hgetall: (key) => client.hgetall(key),
	hset: (key, values) => client.hset(key, values),
	publish: (channel, message) => client.publish(channel, message),
	subscribe: (channel) => client.subscribe(channel),
	...overrides,
});

const createDelegate = () => ({
	redisDidReceive: vi.fn<RedisDelegate["redisDidReceive"]>(),
	redisDidFailToRead: vi.fn<RedisDelegate["redisDidFailToRead"]>(),
	redisDidDisconnect: vi.fn<RedisDelegate["redisDidDisconnect"]>(),
});

const subscribed = async (client: RedisClient) => {
	const redis = new Redis(client, "board");
	const delegate = createDelegate();

	redis.delegate = delegate;
	await redis.subscribe(new AbortController().signal);

	return { redis, delegate };
};

describe("Redis", () => {
	describe("reading", () => {
		it("reads the requested roots and leaves out the ones with nothing stored", async () => {
			const client = new MemoryRedis();
			const redis = new Redis(client, "board");

			client.set("board", "language", '"cs"');
			client.set("board", "theme", '"dark"');

			await expect(redis.get(["language", "tickets"])).resolves.toStrictEqual({ language: "cs" });
		});

		it("reads a missing hash as empty", async () => {
			const redis = new Redis(withOverrides(new MemoryRedis(), { hgetall: async () => null }), "board");

			await expect(redis.get(["language"])).resolves.toStrictEqual({});
		});

		it("asks for automaticDeserialization: false when the hash arrives parsed", async () => {
			const redis = new Redis(withOverrides(new MemoryRedis(), { hgetall: async () => ({ language: "cs" }) }), "board");

			await expect(redis.get(["language"])).rejects.toThrow(RedisReplyError);
			await expect(redis.get(["language"])).rejects.toThrow("automaticDeserialization");
		});
	});

	describe("writing", () => {
		it("stores each entry as JSON and skips an empty batch", async () => {
			const client = new MemoryRedis();
			const redis = new Redis(client, "board");

			await redis.set({ language: "cs", tickets: [] });
			await redis.set({});

			expect(client.writes).toStrictEqual(["language", "tickets"]);
			expect(client.get("board", "tickets")).toBe("[]");
		});

		it("publishes the entries as one JSON message", async () => {
			const client = new MemoryRedis();
			const publish = vi.spyOn(client, "publish");

			await new Redis(client, "board").publish({ language: "cs" });

			expect(publish).toHaveBeenCalledExactlyOnceWith("board", '{"language":"cs"}');
		});
	});

	describe("subscription", () => {
		it("hands over a message that arrives as JSON or already parsed", async () => {
			const client = new MemoryRedis();
			const { delegate } = await subscribed(client);

			client.deliver("board", '{"language":"cs"}');
			client.deliver("board", { language: "de" });

			expect(delegate.redisDidReceive.mock.calls).toStrictEqual([[{ language: "cs" }], [{ language: "de" }]]);
		});

		it("reports a message it can't read", async () => {
			const client = new MemoryRedis();
			const { delegate } = await subscribed(client);

			client.deliver("board", "{");
			client.deliver("board", "[1]");

			expect(delegate.redisDidFailToRead).toHaveBeenNthCalledWith(1, expect.any(SyntaxError));
			expect(delegate.redisDidFailToRead).toHaveBeenNthCalledWith(2, expect.any(RedisMessageError));
			expect(delegate.redisDidReceive).not.toHaveBeenCalled();
		});

		it("rejects when subscribing fails", async () => {
			const client = new MemoryRedis();
			const error = new Error("Unauthorized");

			client.subscribeError = error;

			await expect(new Redis(client, "board").subscribe(new AbortController().signal)).rejects.toBe(error);
		});

		it("rejects when the signal aborts before Redis confirms", async () => {
			const abortController = new AbortController();
			const subscription = new Redis(new MemoryRedis(), "board").subscribe(abortController.signal);

			abortController.abort(new Error("Closed."));

			await expect(subscription).rejects.toThrow("Closed.");
		});

		it("reports a failure after the subscription started as a disconnect", async () => {
			const client = new MemoryRedis();
			const error = new Error("The stream broke.");
			const { delegate } = await subscribed(client);

			client.fail("board", error);

			expect(delegate.redisDidDisconnect).toHaveBeenCalledExactlyOnceWith(error);
		});

		it("ignores the subscription once closed", async () => {
			const client = new MemoryRedis();
			const subscription = client.subscribe("board");
			const { redis, delegate } = await subscribed(withOverrides(client, { subscribe: () => subscription }));

			await redis.close();
			subscription.emit("message", { message: '{"language":"cs"}' });
			subscription.emit("error", new Error("The stream broke."));

			expect(client.subscribers("board")).toBe(0);
			expect(delegate.redisDidReceive).not.toHaveBeenCalled();
			expect(delegate.redisDidDisconnect).not.toHaveBeenCalled();
		});
	});
});
