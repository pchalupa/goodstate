import { Duplex } from "node:stream";
import { promisify } from "node:util";
import zlib from "node:zlib";

import { SseCodec } from "@goodstate/sse-connector/sse-codec";
import type { Store } from "@goodstate/store";
import type { schema } from "example-schema";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { streamSSE } from "hono/streaming";

/** Milliseconds between heartbeat comments, under Bun's 10 s idle limit. */
const HEARTBEAT = 5_000;

/** Largest size a gzip push may decompress to, in bytes. */
export const MAX_PUSH_BYTES = 32 * 1024 * 1024;

/** Gzip options that flush after every event, so each one leaves at once. */
const GZIP_OPTIONS: zlib.ZlibOptions = { level: 6, flush: zlib.constants.Z_SYNC_FLUSH };

const gunzip = promisify(zlib.gunzip);

/** `ResponseInit` with the Workers runtime's `encodeBody`, which other runtimes ignore. */
interface WorkersResponseInit extends ResponseInit {
	encodeBody?: "automatic" | "manual";
}

/** Options for {@link createServer}. */
export interface ServerOptions {
	/** Awaited before each request is served, for example until the stored state has loaded. */
	ready?: () => Promise<void>;
	/** Awaited after a push merges, with a rejection answered by 503 so the client sends the push again. */
	flush?: () => Promise<void>;
	/** Milliseconds after which a stream ends so the client reconnects, unlimited unless set. */
	maxStreamDuration?: number;
}

/**
 * Serves `store` at `/sync` behind CORS, where `POST` merges a pushed batch and `GET` streams a `snapshot` and then
 * `entries`, skipping changes the stream's own `client` pushed.
 */
export function createServer(store: Store<typeof schema>, options: ServerOptions = {}): Hono {
	const server = new Hono();
	const codec = new SseCodec();
	let pushingClient: string | undefined;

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

				const client = c.req.query(SseCodec.queryParams.client);
				const unsubscribe = store.onChange((roots) => {
					if (client !== undefined && client === pushingClient) return;

					void stream.writeSSE(codec.encode({ kind: "entries", entries: store.encode(roots).data }));
				});
				const heartbeat = setInterval(() => void stream.write(": ping\n\n"), HEARTBEAT);

				stream.onAbort(() => cancelled.abort());
				void stream.writeSSE(codec.encode({ kind: "snapshot", entries: store.encode().data }));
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

			const { entries } = codec.decode("entries", body.toString());

			pushingClient = context.req.query(SseCodec.queryParams.client);

			try {
				store.merge(entries);
			} finally {
				pushingClient = undefined;
			}
		} catch (error) {
			if (error instanceof RangeError) {
				return context.body(
					codec.encode({ kind: "failure", failure: { code: "push-too-large", message: String(error), fatal: true } })
						.data,
					413,
					{ "Content-Type": "application/json" },
				);
			}

			return context.body(
				codec.encode({ kind: "failure", failure: { code: "malformed-push", message: String(error), fatal: true } })
					.data,
				400,
				{ "Content-Type": "application/json" },
			);
		}

		try {
			await options.flush?.();
		} catch (error) {
			return context.body(
				codec.encode({ kind: "failure", failure: { code: "flush-failed", message: String(error), fatal: false } }).data,
				503,
				{ "Content-Type": "application/json" },
			);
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
