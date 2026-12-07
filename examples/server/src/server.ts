import { isPlainObject } from "@goodstate/guards/is-plain-object";
import type { Store } from "@goodstate/store";
import type { schema } from "example-schema";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { streamSSE } from "hono/streaming";

/** Milliseconds between heartbeat comments, under the client's 30 s idle timeout and Bun's 10 s. */
const HEARTBEAT = 5_000;

/** Options for `createServer`. */
export interface ServerOptions {
	/** Awaited before each request is served, for example until the stored state has loaded. */
	ready?: () => Promise<void>;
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

	server.get("/sync", (c) =>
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

	server.post("/sync", async (c) => {
		const entries: unknown = await c.req.json().catch(() => undefined);

		if (!isPlainObject(entries)) return c.json({ error: "Expected a JSON object of entries keyed by root name." }, 400);

		try {
			store.merge(entries);
		} catch (error) {
			return c.json({ error: String(error) }, 400);
		}

		return c.body(null, 204);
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
