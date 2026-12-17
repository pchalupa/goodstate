import { Duplex } from "node:stream";
import { promisify } from "node:util";
import zlib from "node:zlib";

import { assertPlainObject } from "@goodstate/guards/assert-plain-object";
import type { Store } from "@goodstate/store";
import type { schema } from "example-schema";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { streamSSE } from "hono/streaming";

/** Milliseconds between heartbeat comments, under Bun's 10 s idle limit. */
const HEARTBEAT = 5_000;

/** Largest decoded push the server accepts, in bytes. */
export const MAX_PUSH_BYTES = 32 * 1024 * 1024;

/** Gzip options that flush after every event, so each one leaves at once. */
const GZIP_OPTIONS: zlib.ZlibOptions = { level: 6, flush: zlib.constants.Z_SYNC_FLUSH };

const gunzip = promisify(zlib.gunzip);

/** `ResponseInit` with the Workers runtime's `encodeBody`, which other runtimes ignore. */
interface WorkersResponseInit extends ResponseInit {
	encodeBody?: "automatic" | "manual";
}

/** Options for `createServer`. */
export interface ServerOptions {
	/** Awaited before each request is served, for example until the stored state has loaded. */
	ready?: () => Promise<void>;
	/** Awaited after a push merges. When it rejects, the push is answered with 503, so the client sends it again. */
	flush?: () => Promise<void>;
	/** Milliseconds after which a stream ends, so the client reconnects. Unlimited unless set. */
	maxStreamDuration?: number;
}

/** Serves `store` at `/sync` behind CORS: `GET` streams its entries and `POST` merges a pushed batch. */
export function createServer(store: Store<typeof schema>, options: ServerOptions = {}): Hono {
	const server = new Hono();

	server.use(cors());

	server.use("/sync", async (_c, next) => {
		await options.ready?.();
		await next();
	});

	server.get(
		"/sync",
		async (c, next) => {
			await next();

			const body = c.res.body;
			const accepted = c.req.header("Accept-Encoding")?.toLowerCase() ?? "";

			if (body && accepted.includes("gzip")) {
				const { readable, writable } = Duplex.toWeb(zlib.createGzip(GZIP_OPTIONS));

				if (readable instanceof ReadableStream && writable instanceof WritableStream) {
					const init: WorkersResponseInit = { status: c.res.status, headers: c.res.headers, encodeBody: "manual" };
					const response = new Response(body.pipeThrough({ readable, writable }), init);

					response.headers.set("Content-Encoding", "gzip");
					response.headers.append("Vary", "Accept-Encoding");
					c.res = response;
				}
			}
		},
		(c) =>
			streamSSE(c, async (stream) => {
				const cancelled = new AbortController();
				const endings = [cancelled.signal, c.req.raw.signal];

				if (options.maxStreamDuration !== undefined) endings.push(AbortSignal.timeout(options.maxStreamDuration));

				const send = (entries: Readonly<Record<string, unknown>>) =>
					void stream.writeSSE({ event: "entries", data: JSON.stringify(entries) });
				const unsubscribe = store.onChange(send);
				const heartbeat = setInterval(() => void stream.write(": ping\n\n"), HEARTBEAT);

				stream.onAbort(() => cancelled.abort());
				send(store.encode().data);
				await aborted(AbortSignal.any(endings));
				clearInterval(heartbeat);
				unsubscribe();
			}),
	);

	server.post("/sync", async (context) => {
		try {
			let body = Buffer.from(await context.req.arrayBuffer());

			if (context.req.header("Content-Encoding")?.toLowerCase() === "gzip") {
				body = await gunzip(body, { maxOutputLength: MAX_PUSH_BYTES });
			}

			const entries: unknown = JSON.parse(body.toString());

			assertPlainObject(entries, "Expected a JSON object of entries keyed by root name.");
			store.merge(entries);
		} catch (error) {
			let status: 400 | 413 = 400;

			if (error instanceof RangeError) status = 413;

			return context.json({ error: String(error) }, status);
		}

		try {
			await options.flush?.();
		} catch (error) {
			return context.json({ error: String(error) }, 503);
		}

		return context.body(null, 204);
	});

	return server;
}

/** Resolves once `signal` aborts. */
function aborted(signal: AbortSignal): Promise<void> {
	return new Promise((resolve) => {
		if (signal.aborted) resolve();

		signal.addEventListener("abort", () => resolve(), { once: true });
	});
}
