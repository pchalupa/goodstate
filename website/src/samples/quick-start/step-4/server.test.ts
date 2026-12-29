import zlib from "node:zlib";

import { SseCodec } from "@goodstate/sse-connector/sse-codec";
import { Store } from "@goodstate/store";
import { describe, expect, it } from "vitest";

import { schema } from "./schema";
import { app, store } from "./server";

const codec = new SseCodec();

const urlOf = (client: string) => `/sync?${SseCodec.queryParams.client}=${client}`;

/** Returns the body of a push that adds one todo. */
const pushOf = (title: string) => {
	const source = new Store(schema);

	source.mutate((draft) => {
		draft.todos.push({ id: crypto.randomUUID(), title, done: false });
	});

	return codec.encode({ kind: "entries", entries: source.encode().data }).data;
};

/** Opens the stream of `client`, where each read returns one event. */
const open = async (client: string) => {
	const response = await app.request(urlOf(client));
	const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();

	return { response, next: async () => (await reader?.read())?.value };
};

const titles = () => store.query((state) => state.todos.map((todo) => todo.title));

describe("quick start server", () => {
	it("opens the stream with a snapshot", async () => {
		const { response, next } = await open("a");

		expect(response.headers.get("Content-Type")).toContain("text/event-stream");
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
		expect(await next()).toMatch(/^event: snapshot\ndata: .*"todos"/);
	});

	it("merges a gzipped push, as SseConnector sends it", async () => {
		const response = await app.request(urlOf("a"), {
			method: "POST",
			headers: { "Content-Encoding": "gzip" },
			body: new Uint8Array(zlib.gzipSync(pushOf("Gzipped"))),
		});

		expect(response.status).toBe(204);
		expect(titles()).toContain("Gzipped");
	});

	it("merges a plain push and streams it only to other clients", async () => {
		const sender = await open("a");
		const other = await open("b");

		await sender.next();
		await other.next();
		await app.request(urlOf("a"), { method: "POST", body: pushOf("From a") });
		await app.request(urlOf("b"), { method: "POST", body: pushOf("From b") });

		expect(await other.next()).toMatch(/^event: entries\n.*From a/);
		expect(await sender.next()).toMatch(/^event: entries\n.*From b/);
		expect(titles()).toStrictEqual(expect.arrayContaining(["From a", "From b"]));
	});

	it("allows a gzipped push from another origin", async () => {
		const { headers } = await app.request(urlOf("a"), {
			method: "OPTIONS",
			headers: {
				Origin: "http://localhost:5173",
				"Access-Control-Request-Method": "POST",
				"Access-Control-Request-Headers": "content-type,content-encoding",
			},
		});

		expect(headers.get("Access-Control-Allow-Origin")).toBe("*");
		expect(headers.get("Access-Control-Allow-Headers")).toBe("content-type,content-encoding");
	});
});
