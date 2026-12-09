import { MemoryRedis } from "@goodstate/redis-connector/tests/memory-redis";
import { Store } from "@goodstate/store";
import { schema } from "example-schema";
import type { Hono } from "hono";
import { afterEach, describe, expect, it, vi } from "vitest";

import { logger } from "./services/logger.js";
import { createVercelServer } from "./vercel-server.js";

const url = "http://localhost/sync";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const encodedLanguage = (language: "en" | "cs") => {
	const source = new Store(schema);

	source.mutate((draft) => {
		draft.language = language;
	});

	return { language: source.encode().data.language };
};

const push = (server: Hono, entries: unknown) =>
	server.request(url, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(entries),
	});

const firstEvent = async (server: Hono) => {
	const reader = (await server.request(url)).body?.pipeThrough(new TextDecoderStream()).getReader();

	if (!reader) throw new Error("The response has no body.");

	let text = "";

	try {
		while (!text.includes("\n\n")) {
			const { done, value } = await reader.read();

			if (done) throw new Error("The stream ended before its first event.");

			text += value;
		}
	} finally {
		await reader.cancel();
	}

	const fields = new Map<string, string>();

	for (const line of text.slice(0, text.indexOf("\n\n")).split("\n")) {
		const separator = line.indexOf(": ");

		if (separator > 0) fields.set(line.slice(0, separator), line.slice(separator + 2));
	}

	return {
		event: fields.get("event") ?? "message",
		data: JSON.parse(fields.get("data") ?? "null"),
	};
};

describe("createVercelServer", () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("serves a push to an instance that starts later", async () => {
		const redis = new MemoryRedis();
		const pushed = encodedLanguage("cs");
		const response = await push(createVercelServer(redis, "board"), pushed);

		expect(response.status).toBe(204);
		await settle();

		expect(await firstEvent(createVercelServer(redis, "board"))).toStrictEqual({
			event: "entries",
			data: expect.objectContaining(pushed),
		});
	});

	it("passes a push to an instance that is already running", async () => {
		const redis = new MemoryRedis();
		const first = createVercelServer(redis, "board");
		const second = createVercelServer(redis, "board");
		const pushed = encodedLanguage("cs");

		await firstEvent(second);
		await push(first, pushed);
		await settle();

		expect(await firstEvent(second)).toStrictEqual({
			event: "entries",
			data: expect.objectContaining(pushed),
		});
	});

	it("answers a push with 503 when Redis can't store it", async () => {
		const redis = new MemoryRedis();
		const error = vi.spyOn(logger, "error").mockReturnValue(undefined);
		const server = createVercelServer(redis, "board");

		await firstEvent(server);
		await settle();
		vi.spyOn(redis, "hset").mockRejectedValueOnce(new Error("Redis is unreachable."));

		const response = await push(server, encodedLanguage("cs"));

		expect(response.status).toBe(503);
		expect(error).toHaveBeenCalledExactlyOnceWith({ err: new Error("Redis is unreachable.") }, "Redis sync failed");
		expect((await push(server, encodedLanguage("cs"))).status).toBe(204);
	});

	it("reloads the stored state on a request once its connection is a minute old", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });

		const redis = new MemoryRedis();
		const server = createVercelServer(redis, "board");
		const missed = encodedLanguage("cs");

		await firstEvent(server);
		redis.set("board", "language", JSON.stringify(missed.language));

		expect((await firstEvent(server)).data).not.toStrictEqual(expect.objectContaining(missed));

		vi.setSystemTime(Date.now() + 60_000);

		expect((await firstEvent(server)).data).toStrictEqual(expect.objectContaining(missed));
	});

	it("answers with an error while it can't subscribe and subscribes again on the next request", async () => {
		const redis = new MemoryRedis();
		const error = vi.spyOn(logger, "error").mockReturnValue(undefined);
		const first = createVercelServer(redis, "board");
		const second = createVercelServer(redis, "board");
		const pushed = encodedLanguage("cs");

		redis.subscribeError = new Error("The subscription failed.");
		expect((await second.request(url)).status).toBe(500);
		redis.subscribeError = undefined;
		await firstEvent(second);
		await settle();
		await push(first, pushed);
		await settle();

		expect(error).toHaveBeenCalledExactlyOnceWith({ err: expect.any(Error) }, "Redis sync failed");
		expect(await firstEvent(second)).toStrictEqual({
			event: "entries",
			data: expect.objectContaining(pushed),
		});
	});

	it("answers a request with an error while the stored state can't load", async () => {
		const redis = new MemoryRedis();
		const error = vi.spyOn(logger, "error").mockReturnValue(undefined);

		redis.set("board", "language", "{");

		const response = await createVercelServer(redis, "board").request(url);

		expect(response.status).toBe(500);
		expect(error).toHaveBeenCalledExactlyOnceWith({ err: expect.any(SyntaxError) }, "Redis sync failed");
	});
});
