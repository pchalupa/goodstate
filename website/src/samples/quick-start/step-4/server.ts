import zlib from "node:zlib";

import { SseCodec } from "@goodstate/sse-connector/sse-codec";
import { Store } from "@goodstate/store";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { streamSSE } from "hono/streaming";

import { schema } from "./schema";

export const store = new Store(schema);

export const app = new Hono();

const codec = new SseCodec();
let pushingClient: string | undefined;

app.use(cors());

app.get("/sync", (context) =>
	streamSSE(context, async (stream) => {
		const client = context.req.query(SseCodec.queryParams.client);
		const unsubscribe = store.onChange((roots) => {
			if (client === undefined || client !== pushingClient) {
				void stream.writeSSE(codec.encode({ kind: "entries", entries: store.encode(roots).data }));
			}
		});
		const closed = new Promise<void>((resolve) => stream.onAbort(resolve));

		await stream.writeSSE(codec.encode({ kind: "snapshot", entries: store.encode().data }));
		await closed;
		unsubscribe();
	}),
);

app.post("/sync", async (context) => {
	let body = Buffer.from(await context.req.arrayBuffer());

	if (context.req.header("Content-Encoding")?.toLowerCase() === "gzip") {
		body = zlib.gunzipSync(body, { maxOutputLength: 32 * 1024 * 1024 });
	}

	const { entries } = codec.decode("entries", body.toString());

	pushingClient = context.req.query(SseCodec.queryParams.client);
	try {
		store.merge(entries);
	} finally {
		pushingClient = undefined;
	}

	return context.body(null, 204);
});
