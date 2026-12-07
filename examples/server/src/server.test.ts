import { once } from "node:events";

import { SseConnector } from "@goodstate/sse-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { serve } from "@hono/node-server";
import { schema } from "example-schema";
import { afterEach, describe, expect, it, vi } from "vitest";

import { readFirstEvent } from "./read-first-event.js";
import { createServer, type ServerOptions } from "./server.js";

const url = "http://localhost/sync";

const engines: Array<SyncEngine<SseConnector>> = [];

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

const push = (app: App, body: string) =>
	app.request(url, {
		method: "POST",
		headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
		body,
	});

/** A client store that dials the app in process. */
const connect = (app: App) => {
	const client = new Store(schema);
	const engine = new SyncEngine(
		client,
		new SseConnector(new URL(url), {
			fetch: async (input, init) => app.request(input, init),
		}),
	);
	const onError = vi.fn();

	engines.push(engine);
	engine.onError(onError);
	engine.connect();

	return { client, engine, onError };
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

describe("createServer", () => {
	afterEach(() => {
		for (const engine of engines.splice(0)) engine.dispose();

		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("streams the full state as the first event", async () => {
		const { store, app } = createApp();

		store.mutate((draft) => {
			draft.language = "cs";
		});

		const response = await app.request(url, { headers: { Origin: "http://localhost:3000" } });

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toBe("text/event-stream");
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
		expect(await readFirstEvent(response)).toStrictEqual({
			event: "entries",
			data: JSON.parse(JSON.stringify(store.encode().data)),
		});
	});

	it("sends a heartbeat every 5 s", async () => {
		vi.useFakeTimers();

		const { app } = createApp();
		const stream = readText(await app.request(url));

		await vi.advanceTimersByTimeAsync(4_999);

		expect(stream.read.text).not.toContain(": ping");

		await vi.advanceTimersByTimeAsync(1);

		expect(stream.read.text).toContain(": ping\n\n");

		await stream.cancel();
	});

	it("ends a stream at its maximum duration", async () => {
		const { app } = createApp({ maxStreamDuration: 20 });
		const stream = readText(await app.request(url));

		await stream.reading;

		expect(stream.read.text).toContain("event: entries");
	});

	it("stops listening to the store once the client cancels the stream", async () => {
		const { store, app } = createApp();
		const unsubscribe = vi.fn();

		vi.spyOn(store, "onChange").mockReturnValue(unsubscribe);
		await readFirstEvent(await app.request(url));

		await vi.waitFor(() => {
			expect(unsubscribe).toHaveBeenCalledOnce();
		});
	});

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
			expect(stream.read.text).toContain("event: entries");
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
		["isn't an object", "[1]"],
		["has an entry that doesn't decode", JSON.stringify({ language: "garbage" })],
	])("answers 400 with an error when a push %s", async (_reason, body) => {
		const { store, app } = createApp();
		const response = await push(app, body);

		expect(response.status).toBe(400);
		expect(await response.json()).toStrictEqual({ error: expect.any(String) });
		expect(store.query((state) => state.language)).toBe("en");
	});

	it("answers a CORS preflight", async () => {
		const { app } = createApp();

		const response = await app.request(url, {
			method: "OPTIONS",
			headers: {
				Origin: "http://localhost:3000",
				"Access-Control-Request-Method": "POST",
				"Access-Control-Request-Headers": "Content-Type",
			},
		});

		expect(response.status).toBe(204);
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
		expect(response.headers.get("Access-Control-Allow-Methods")).toContain("POST");
		expect(response.headers.get("Access-Control-Allow-Headers")).toBe("Content-Type");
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

	it("syncs edits between clients", async () => {
		const { store, app } = createApp();
		const first = connect(app);
		const second = connect(app);

		await Promise.all([first.engine.ready(), second.engine.ready()]);

		first.client.mutate((draft) => {
			draft.language = "cs";
		});

		await vi.waitFor(() => {
			expect(second.client.query((state) => state.language)).toBe("cs");
		});
		expect(store.query((state) => state.language)).toBe("cs");
	});

	it("streams a change the server makes itself to every client", async () => {
		const { store, app } = createApp();
		const clients = [connect(app), connect(app)];

		await Promise.all(clients.map(({ engine }) => engine.ready()));

		store.mutate((draft) => {
			draft.boards.push({ id: "roadmap", name: "Roadmap", description: "", tickets: [] });
		});

		await vi.waitFor(() => {
			for (const { client } of clients) {
				expect(client.query((state) => state.boards.map((board) => board.name))).toStrictEqual(["Roadmap"]);
			}
		});
	});

	it("converges three clients after concurrent edits", async () => {
		const { store, app } = createApp();
		const clients = [connect(app), connect(app), connect(app)];
		const snapshot = (replica: Store<typeof schema>) => replica.query((state) => state);

		await Promise.all(clients.map(({ engine }) => engine.ready()));

		for (const [index, { client }] of clients.entries()) {
			client.mutate((draft) => {
				draft.boards.push({ id: `board-${index}`, name: `Board ${index}`, description: "", tickets: [] });
			});
		}

		await vi.waitFor(() => {
			expect(snapshot(store).boards).toHaveLength(3);

			for (const { client } of clients) expect(snapshot(client)).toStrictEqual(snapshot(store));
		});
		expect(clients.every(({ onError }) => onError.mock.calls.length === 0)).toBe(true);
	});
});
