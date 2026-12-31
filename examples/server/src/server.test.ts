import { once } from "node:events";
import zlib from "node:zlib";

import { Store } from "@goodstate/store";
import { serve } from "@hono/node-server";
import { schema } from "example-schema";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createServer, MAX_PUSH_BYTES, type ServerOptions } from "./server.js";

const url = "http://localhost/sync";

const createApp = (options?: ServerOptions) => {
	const store = new Store(schema);

	return { store, app: createServer(store, options) };
};

type App = ReturnType<typeof createApp>["app"];

const encodedLanguage = (language: "en" | "cs") => {
	const source = new Store(schema);

	source.mutate((draft) => {
		draft.language = language;
	});

	return { language: source.encode().data.language };
};

const push = (app: App, body: string | Uint8Array<ArrayBuffer>, headers: Record<string, string> = {}, query = "") =>
	app.request(`${url}${query}`, {
		method: "POST",
		headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", ...headers },
		body,
	});

/** Copies a Node buffer into a `Uint8Array` that `fetch` accepts as a body. */
const bytes = (buffer: Buffer) => new Uint8Array(buffer);

/** Gunzips a response's body when its `Content-Encoding` is `gzip`, as `fetch` does. */
const decoded = (response: Response) => {
	let body = response.body;

	if (response.headers.get("Content-Encoding") === "gzip") {
		body = body?.pipeThrough(new DecompressionStream("gzip")) ?? null;
	}

	return new Response(body);
};

/** Collects the text of a stream until it ends. */
const readText = (response: Response) => {
	const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
	const read = { text: "" };
	const reading = (async () => {
		if (!reader) return;

		while (true) {
			const { done, value } = await reader.read();

			if (done) break;

			read.text += value;
		}
	})();

	return { read, reading, cancel: () => reader?.cancel() };
};

/** `Accept-Encoding` headers that ask for no compression and for gzip. */
const acceptEncodings: Array<Record<string, string>> = [{}, { "Accept-Encoding": "gzip, deflate, br" }];

/** Returns the complete events named `name` in a stream's text so far. */
const events = (text: string, name: string) =>
	text
		.split("\n\n")
		.slice(0, -1)
		.filter((event) => event.startsWith(`event: ${name}\n`));

/** Parses the data of an event as JSON. */
const dataOf = (event: string | undefined) => JSON.parse(event?.split("\ndata: ")[1] ?? "null");

/** Body of a push answered 400. */
const malformedPush = { code: "malformed-push", message: expect.any(String), fatal: true };

describe("createServer", () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("streams the full state as a snapshot", async () => {
		const { store, app } = createApp();

		store.mutate((draft) => {
			draft.language = "cs";
		});

		const response = await app.request(url, { headers: { Origin: "http://localhost:3000" } });

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toBe("text/event-stream");
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");

		const stream = readText(response);

		await vi.waitFor(() => {
			expect(stream.read.text).toContain("event: snapshot");
		});

		const event = stream.read.text.split("\n\n")[0];

		expect(event).toMatch(/^event: snapshot\n/);
		expect(dataOf(event)).toStrictEqual(JSON.parse(JSON.stringify(store.encode().data)));
		await stream.cancel();
	});

	it("streams a push to other clients but not to the one that pushed, which still gets later changes", async () => {
		const { store, app } = createApp();
		const a = readText(await app.request(`${url}?client=a`));
		const b = readText(await app.request(`${url}?client=b`));

		await vi.waitFor(() => {
			expect(events(a.read.text, "snapshot")).toHaveLength(1);
			expect(events(b.read.text, "snapshot")).toHaveLength(1);
		});
		await push(app, JSON.stringify(encodedLanguage("cs")), {}, "?client=a");

		await vi.waitFor(() => {
			expect(events(b.read.text, "entries")).toHaveLength(1);
		});
		expect(events(b.read.text, "entries")[0]).toContain('"cs"');
		expect(events(a.read.text, "entries")).toHaveLength(0);

		store.mutate((draft) => {
			draft.language = "en";
		});

		await vi.waitFor(() => {
			expect(events(a.read.text, "entries")).toHaveLength(1);
		});
		expect(events(a.read.text, "entries")[0]).toContain('"en"');

		await a.cancel();
		await b.cancel();
	});

	it("streams only the roots a change touched", async () => {
		const { store, app } = createApp();
		const stream = readText(await app.request(url));

		await vi.waitFor(() => {
			expect(events(stream.read.text, "snapshot")).toHaveLength(1);
		});
		store.mutate((draft) => {
			draft.language = "cs";
		});

		await vi.waitFor(() => {
			expect(events(stream.read.text, "entries")).toHaveLength(1);
		});

		expect(dataOf(events(stream.read.text, "entries")[0])).toStrictEqual({ language: store.encode().data.language });

		await stream.cancel();
	});

	it("streams a push without client to every stream", async () => {
		const { app } = createApp();
		const a = readText(await app.request(`${url}?client=a`));
		const anonymous = readText(await app.request(url));

		await vi.waitFor(() => {
			expect(events(a.read.text, "snapshot")).toHaveLength(1);
			expect(events(anonymous.read.text, "snapshot")).toHaveLength(1);
		});
		await push(app, JSON.stringify(encodedLanguage("cs")));

		await vi.waitFor(() => {
			expect(events(a.read.text, "entries")).toHaveLength(1);
			expect(events(anonymous.read.text, "entries")).toHaveLength(1);
		});

		await a.cancel();
		await anonymous.cancel();
	});

	it("streams gzip, flushed after every event, when the client accepts gzip", async () => {
		const { store, app } = createApp();

		const response = await app.request(url, { headers: { "Accept-Encoding": "GZIP, deflate, br" } });

		expect(response.headers.get("Content-Encoding")).toBe("gzip");
		expect(response.headers.get("Content-Type")).toBe("text/event-stream");
		expect(response.headers.get("Vary")).toContain("Accept-Encoding");

		const stream = readText(decoded(response));

		await vi.waitFor(() => {
			expect(events(stream.read.text, "snapshot")).toHaveLength(1);
		});
		expect(dataOf(events(stream.read.text, "snapshot")[0])).toHaveProperty("language");

		store.mutate((draft) => {
			draft.language = "cs";
		});

		await vi.waitFor(() => {
			expect(events(stream.read.text, "entries")).toHaveLength(1);
		});
		expect(events(stream.read.text, "entries")[0]).toContain('"cs"');
		await stream.cancel();
	});

	it("streams plain text when the client accepts an encoding other than gzip", async () => {
		const { app } = createApp();

		const response = await app.request(url, { headers: { "Accept-Encoding": "br" } });

		expect(response.headers.get("Content-Encoding")).toBeNull();

		const stream = readText(response);

		await vi.waitFor(() => {
			expect(stream.read.text).toContain("event: snapshot");
		});
		await stream.cancel();
	});

	it("sends a heartbeat every 5 s until the stream ends", async () => {
		vi.useFakeTimers();

		const { app } = createApp();
		const stream = readText(await app.request(url));

		await vi.advanceTimersByTimeAsync(4_999);

		expect(stream.read.text).not.toContain(": ping");

		await vi.advanceTimersByTimeAsync(1);

		expect(stream.read.text).toContain(": ping\n\n");

		await stream.cancel();

		await vi.waitFor(() => {
			expect(vi.getTimerCount()).toBe(0);
		});
	});

	it.each(acceptEncodings)("ends a stream at its maximum duration when the client sends %o", async (headers) => {
		const { app } = createApp({ maxStreamDuration: 20 });
		const stream = readText(decoded(await app.request(url, { headers })));

		await stream.reading;

		expect(stream.read.text).toContain("event: snapshot");
	});

	it.each(acceptEncodings)(
		"stops listening to the store once the client cancels a stream it sent %o",
		async (headers) => {
			const { store, app } = createApp();
			const unsubscribe = vi.fn();

			vi.spyOn(store, "onChange").mockReturnValue(unsubscribe);
			const stream = readText(decoded(await app.request(url, { headers })));

			await vi.waitFor(() => {
				expect(stream.read.text).toContain("event: snapshot");
			});
			await stream.cancel();

			await vi.waitFor(() => {
				expect(unsubscribe).toHaveBeenCalledOnce();
			});
		},
	);

	it("stops listening to the store once the request aborts", async () => {
		const { store, app } = createApp();
		const unsubscribe = vi.fn();
		const controller = new AbortController();

		vi.spyOn(store, "onChange").mockReturnValue(unsubscribe);
		await app.request(url, { signal: controller.signal });

		expect(unsubscribe).not.toHaveBeenCalled();

		controller.abort();

		await vi.waitFor(() => {
			expect(unsubscribe).toHaveBeenCalledOnce();
		});
	});

	it("stops listening to the store at once when the request had already aborted", async () => {
		const { store, app } = createApp();
		const unsubscribe = vi.fn();

		vi.spyOn(store, "onChange").mockReturnValue(unsubscribe);
		await app.request(url, { signal: AbortSignal.abort() });

		await vi.waitFor(() => {
			expect(unsubscribe).toHaveBeenCalledOnce();
		});
	});

	it("stops listening to the store once the HTTP server closes its connections", async () => {
		const { store, app } = createApp();
		const unsubscribe = vi.fn();

		vi.spyOn(store, "onChange").mockReturnValue(unsubscribe);

		const server = serve({ fetch: app.fetch, port: 0, hostname: "127.0.0.1" });

		await once(server, "listening");

		const address = server.address();

		if (!address || typeof address === "string") throw new Error("The server has no port.");

		const stream = readText(await fetch(`http://127.0.0.1:${address.port}/sync`));
		const ended = stream.reading.catch(() => undefined);

		await vi.waitFor(() => {
			expect(stream.read.text).toContain("event: snapshot");
		});

		const closed = once(server, "close");

		server.close();

		if ("closeAllConnections" in server) server.closeAllConnections();

		await Promise.all([closed, ended]);
		await vi.waitFor(() => {
			expect(unsubscribe).toHaveBeenCalledOnce();
		});
	});

	it("merges a push into the store", async () => {
		const { store, app } = createApp();

		const response = await push(app, JSON.stringify(encodedLanguage("cs")));

		expect(response.status).toBe(204);
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
		expect(store.query((state) => state.language)).toBe("cs");
	});

	it.each([
		["isn't JSON", "nope"],
		["has an entry that doesn't decode", JSON.stringify({ language: "garbage" })],
	])("answers 400 with an error when a push %s", async (_reason, body) => {
		const { store, app } = createApp();
		const response = await push(app, body);

		expect(response.status).toBe(400);
		expect(response.headers.get("Content-Type")).toBe("application/json");
		expect(await response.json()).toStrictEqual(malformedPush);
		expect(store.query((state) => state.language)).toBe("en");
	});

	it("merges a gzip push into the store", async () => {
		const { store, app } = createApp();

		const response = await push(app, bytes(zlib.gzipSync(JSON.stringify(encodedLanguage("cs")))), {
			"Content-Encoding": "gzip",
		});

		expect(response.status).toBe(204);
		expect(store.query((state) => state.language)).toBe("cs");
	});

	it("answers 400 to a corrupt gzip push", async () => {
		const { store, app } = createApp();

		const response = await push(app, new Uint8Array([1, 2, 3]), { "Content-Encoding": "gzip" });

		expect(response.status).toBe(400);
		expect(await response.json()).toStrictEqual(malformedPush);
		expect(store.query((state) => state.language)).toBe("en");
	});

	it("answers 413 when a gzip push decodes past the cap", async () => {
		const { store, app } = createApp();

		const response = await push(app, bytes(zlib.gzipSync(Buffer.alloc(MAX_PUSH_BYTES + 1, 32))), {
			"Content-Encoding": "gzip",
		});

		expect(response.status).toBe(413);
		expect(response.headers.get("Content-Type")).toBe("application/json");
		expect(await response.json()).toStrictEqual({ code: "push-too-large", message: expect.any(String), fatal: true });
		expect(store.query((state) => state.language)).toBe("en");
	});

	it("answers a CORS preflight that allows Content-Encoding", async () => {
		const { app } = createApp();

		const response = await app.request(url, {
			method: "OPTIONS",
			headers: {
				Origin: "http://localhost:3000",
				"Access-Control-Request-Method": "POST",
				"Access-Control-Request-Headers": "Content-Type, Content-Encoding",
			},
		});

		expect(response.status).toBe(204);
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
		expect(response.headers.get("Access-Control-Allow-Methods")).toContain("POST");
		expect(response.headers.get("Access-Control-Allow-Headers")?.toLowerCase()).toContain("content-encoding");
	});

	it("waits for ready before it serves a request", async () => {
		let resolve = () => {};
		const ready = new Promise<void>((settle) => {
			resolve = settle;
		});
		const { app } = createApp({ ready: () => ready });
		let answered = false;

		const response = Promise.resolve(push(app, JSON.stringify(encodedLanguage("cs")))).finally(() => {
			answered = true;
		});

		await new Promise((settle) => setTimeout(settle, 10));

		expect(answered).toBe(false);

		resolve();

		expect((await response).status).toBe(204);
	});

	it("answers a push once the merged state is flushed", async () => {
		let resolve = () => {};
		const flushed = new Promise<void>((settle) => {
			resolve = settle;
		});
		const { store, app } = createApp({ flush: () => flushed });
		let answered = false;

		const response = Promise.resolve(push(app, JSON.stringify(encodedLanguage("cs")))).finally(() => {
			answered = true;
		});

		await new Promise((settle) => setTimeout(settle, 10));

		expect(store.query((state) => state.language)).toBe("cs");
		expect(answered).toBe(false);

		resolve();

		expect((await response).status).toBe(204);
	});

	it("answers 503 with an error when the merged state can't be flushed", async () => {
		const { app } = createApp({ flush: () => Promise.reject(new Error("Redis is unreachable.")) });

		const response = await push(app, JSON.stringify(encodedLanguage("cs")));

		expect(response.status).toBe(503);
		expect(response.headers.get("Content-Type")).toBe("application/json");
		expect(await response.json()).toStrictEqual({
			code: "flush-failed",
			message: "Error: Redis is unreachable.",
			fatal: false,
		});
	});
});
