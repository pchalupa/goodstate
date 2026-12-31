---
name: goodstate-server
description: Use when adding a Goodstate sync server to a backend or serverless function on Express, Hono, Next.js or another framework, such as the endpoint or route that `SseConnector` from `@goodstate/sse-connector` talks to, serving server-sent events (SSE) with `SseCodec`, or keeping a server's store in Redis with `@goodstate/redis-connector` or in a Cloudflare Durable Object with `@goodstate/durable-object-connector`.
---

# Goodstate server

Read the `goodstate` skill first: it teaches the store, `mutate` and how replicas merge, and this skill assumes all three. A Goodstate server is two routes you add to the backend you already have, on any framework that runs JavaScript. Goodstate has no server package and no server framework.

## Mental model

- **The server is a replica.** It keeps one long-lived `Store` with the clients' schema, merges every push into it and streams every change of it. Merging keeps its copy from going back to an older state, and a client that connects later gets the merged state. Import the schema from the module the clients use.
- **One URL, two methods.** `SseConnector(url)` streams from `GET url` with `EventSource` and sends each batch as `POST url`. It adds `client`, a random id per connector, to the query of both, and keeps the URL's own query parameters.
- **The stream carries the data.** `GET` sends a `snapshot` event with every root, then one `entries` event per change with the roots it touched. `EventSource` reconnects a dropped stream by itself, and the new stream starts with a fresh `snapshot`, so there is no pull route and no resume logic.

## Step 1: Add the two routes

Install `@goodstate/sse-connector`, `@goodstate/store` and `@goodstate/schema`. The handlers take a Fetch API `Request` and return a `Response`, and gunzip pushes with `node:zlib`.

```ts
import { Duplex } from "node:stream";
import { promisify } from "node:util";
import zlib from "node:zlib";

import type { Schema } from "@goodstate/schema";
import { SseCodec } from "@goodstate/sse-connector/sse-codec";
import type { Store } from "@goodstate/store";

/** Largest push accepted, in bytes, both as sent and after gunzip. */
const MAX_PUSH_BYTES = 32 * 1024 * 1024;
const gunzip = promisify(zlib.gunzip);
const codec = new SseCodec();

/** Serves `store` to `SseConnector` clients: mount `stream` as `GET` and `push` as `POST` at one URL. */
export function createSyncRoutes<StoreSchema extends Schema>(
	store: Store<StoreSchema>,
	options: { ready?: () => Promise<void>; flush?: () => Promise<void> } = {},
) {
	let pushingClient: string | undefined;

	async function stream(request: Request): Promise<Response> {
		await options.ready?.();

		const client = new URL(request.url).searchParams.get(SseCodec.queryParams.client);
		const encoder = new TextEncoder();
		let stop = () => {};
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				const write = (text: string) => {
					try {
						controller.enqueue(encoder.encode(text));
					} catch {
						stop();
					}
				};
				const send = ({ event, data }: { event: string; data: string }) => write(`event: ${event}\ndata: ${data}\n\n`);
				const unsubscribe = store.onChange((roots) => {
					if (client !== null && client === pushingClient) return;

					send(codec.encode({ kind: "entries", entries: store.encode(roots).data }));
				});
				const heartbeat = setInterval(() => write(": ping\n\n"), 5_000);

				stop = () => {
					clearInterval(heartbeat);
					unsubscribe();
				};
				request.signal.addEventListener("abort", () => stop(), { once: true });
				if (request.signal.aborted) stop();
				send(codec.encode({ kind: "snapshot", entries: store.encode().data }));
			},
			cancel() {
				stop();
			},
		});

		const headers = { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" };
		if (request.headers.get("Accept-Encoding")?.toLowerCase().includes("gzip")) {
			const { readable, writable } = Duplex.toWeb(zlib.createGzip({ level: 6, flush: zlib.constants.Z_SYNC_FLUSH }));

			if (readable instanceof ReadableStream && writable instanceof WritableStream) {
				const gzipped = body.pipeThrough({ readable, writable });
				return new Response(gzipped, { headers: { ...headers, "Content-Encoding": "gzip", Vary: "Accept-Encoding" } });
			}
		}

		return new Response(body, { headers });
	}

	async function push(request: Request): Promise<Response> {
		await options.ready?.();

		try {
			if (Number(request.headers.get("Content-Length")) > MAX_PUSH_BYTES) throw new RangeError("Push too large");

			let body = Buffer.from(await request.arrayBuffer());

			if (body.byteLength > MAX_PUSH_BYTES) throw new RangeError("Push too large");

			if (request.headers.get("Content-Encoding")?.toLowerCase() === "gzip") {
				body = await gunzip(body, { maxOutputLength: MAX_PUSH_BYTES });
			}

			const { entries } = codec.decode("entries", body.toString());

			pushingClient = new URL(request.url).searchParams.get(SseCodec.queryParams.client) ?? undefined;

			try {
				store.merge(entries);
			} finally {
				pushingClient = undefined;
			}
		} catch (error) {
			if (error instanceof RangeError) return failure(413, "push-too-large", "The push is too large.", true, error);

			return failure(400, "malformed-push", "The push isn't valid entries.", true, error);
		}

		try {
			await options.flush?.();
		} catch (error) {
			return failure(503, "flush-failed", "The push couldn't be stored.", false, error);
		}

		return new Response(null, { status: 204 });
	}

	return { stream, push };
}

function failure(status: number, code: string, message: string, fatal: boolean, error: unknown): Response {
	const { data } = codec.encode({ kind: "failure", failure: { code, message, fatal } });

	console.error(`Push answered ${status} ${code}`, error);

	return new Response(data, { status, headers: { "Content-Type": "application/json" } });
}
```

- Create the store and call `createSyncRoutes(store)` once per process, at module scope, and mount `stream` as `GET` and `push` as `POST` at the URL the clients pass to `SseConnector`, such as `/sync`. In Hono, pass `c.req.raw` and return the `Response`. [`examples/server/src/server.ts`](https://github.com/pchalupa/goodstate/blob/main/examples/server/src/server.ts) serves the same routes with Hono's own helpers. Next.js route handlers on the Node.js runtime take them as they are. On Express, port both functions to `req` and `res` and set the body parser's limit to `MAX_PUSH_BYTES`. The sample runs on Node and on Cloudflare Workers, where `examples/server` runs. On Bun, Deno or another runtime, check that each event reaches the client at once with gzip on, or drop the gzip branch: an uncompressed stream is valid. Edge runtimes without `node:zlib` can't run it as written.
- `stream` subscribes before it sends the `snapshot`, and skips a change while `push` merges the same `client`'s batch. `onChange` runs inside `merge`, so `pushingClient` is set only around that call. A write to a closed stream must never throw: `onChange` listeners run inside `merge` and `mutate`, and a throwing listener fails the push of another client. `write` stops the stream instead.
- `stream` gzips with one compressor per stream that flushes after every event. Anything else that compresses the stream, such as Express's `compression()` middleware or a proxy, must flush after every event too, or events wait in its buffer. In a Cloudflare Worker, add `encodeBody: "manual"` to the gzipped `Response`'s options, or Cloudflare compresses it again and clients can't read it.
- `push` accepts `Content-Encoding: gzip` and plain JSON: React Native's Hermes has no `CompressionStream` and sends plain JSON. It answers `413` when the declared length, the body or its gunzipped form passes `MAX_PUSH_BYTES`, and sends clients a generic message while the error goes to the server's log.
- Put both routes behind the backend's authentication. `EventSource` sends no custom headers and `fetch` sends cookies only to its own origin, so authenticate with a same-origin cookie, or a token in the URL you pass to `SseConnector`, which keeps the URL's query parameters. A URL token is fixed for the connector's life and lands in access logs, as the reference below explains. Cross-origin clients need CORS on both methods, and the preflight for `POST` must allow the `Content-Type` and `Content-Encoding` headers.
- [`references/protocol.md`](references/protocol.md) covers how clients react to each answer and `failure` event, revoking access, tokens in the URL, and closing the stream.

## Step 2: Keep the state across restarts and instances

Durability is a sync engine on the server's store, the way a browser attaches IndexedDB. Without one, the store lives in the process's memory: a restart empties it, and each instance of a scaled or serverless deployment holds its own store, so a push to one instance never reaches streams on another. Install `@goodstate/sync-engine` and the connector's package, attach a sync engine to the server's store, and pass its `ready` and `flush` to `createSyncRoutes`. Import the clients' schema instead of the inline one:

```ts
import { DurableObjectConnector, type DurableObjectStorage } from "@goodstate/durable-object-connector";
import { type RedisClient, RedisConnector } from "@goodstate/redis-connector";
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { Connector } from "@goodstate/sync-engine/connector";

const schema = new Schema({ todos: array(object({ id: string(), title: string() })) });

export const createRedisStore = (redis: RedisClient) => persist(new RedisConnector(redis, "todos"));
export const createDurableObjectStore = (storage: DurableObjectStorage) => persist(new DurableObjectConnector(storage));

function persist(connector: Connector) {
	const store = new Store(schema);
	const sync = new SyncEngine(store, connector);
	sync.onError((error) => console.error("Server storage failed", error));

	const ready = () => {
		sync.connect();
		sync.retry();

		return sync.ready();
	};

	return { store, sync, ready, flush: () => sync.flush() };
}
```

- `ready()` runs before each request. It connects the engine the first time, reconnects it after a failure, and waits until the stored state is loaded. `flush()` runs after a push merges, so the push is answered only once its change is stored. When storage fails, the push is answered with `503` and a non-fatal failure.
- **Redis** suits Node servers and serverless functions. Create one store per instance at module scope: `createRedisStore(new Redis({ url, token, automaticDeserialization: false }))` with `Redis` from `@upstash/redis`. The connector parses the JSON itself, so turn Upstash's deserialization off. Any client with `hgetall`, `hset`, `publish` and `subscribe` in Upstash's shape works. Each instance merges what the others publish, so a push to one instance reaches the streams on all of them. Upstash's subscriber stops delivering without an error when its connection breaks, so an instance that lives longer than a few requests calls `sync.reconnect()` once its connection gets old. A client can still receive its own change back when it pushes to one instance and streams from another, which only costs traffic: merging it changes nothing.
- **A Durable Object** runs as one instance, so nothing syncs between instances. Call `createDurableObjectStore(ctx.storage)` and `createSyncRoutes` in the object's constructor and serve from its `fetch`. The Worker routes every request for a document to the same object, such as `env.STORE.getByName("todos").fetch(request)`. While any stream is open the object stays active and is billed. [`examples/server/src/worker.ts`](https://github.com/pchalupa/goodstate/blob/main/examples/server/src/worker.ts) is a complete Worker.
- **A file** suits one long-lived Node server with a disk. Open it once at module scope with `const file = await open("./todos.json", constants.O_RDWR | constants.O_CREAT)`, where `open` and `constants` come from `node:fs/promises`. Then call `persist(new FileSystemConnector(file))`, with `FileSystemConnector` from `@goodstate/file-system-connector`. It overwrites the whole file in place on every save, so run one server process with one engine per file and keep a backup, because a crash during a save can break it.

## Wrong patterns

**Installing a server package.**

```sh
npm install @goodstate/server
```

`@goodstate/server` doesn't exist, and neither does any server-side helper beyond `SseCodec`. Write the two routes from Step 1 in the backend you have.

**Echoing a push to the client that sent it, or skipping past `merge`.**

```ts
const unsubscribe = store.onChange((roots) => send({ kind: "entries", entries: store.encode(roots).data }));
pushingClient = client;
store.merge(entries);
await options.flush?.();
pushingClient = undefined;
```

Every change sends its whole root, so an echo sends the client that made an edit a full copy of what it just pushed. Keeping `pushingClient` set across an `await` is worse: changes from other clients or instances that merge meanwhile are skipped for that client, and it never receives them. Skip only while `merge` runs, with `try`/`finally`, as `push` does in Step 1.

**Compressing the event stream with `CompressionStream` or Hono's `compress`.**

```ts
return new Response(body.pipeThrough(new CompressionStream("gzip")), { headers: { "Content-Encoding": "gzip" } });
```

Neither can flush, so events wait in the compressor's buffer: piped through `CompressionStream`, the first event never reached the client, because its 17.8 KB stayed in the buffer. Hono's `compress` skips `text/event-stream` for this reason. Whatever compresses the stream, middleware or proxy, must flush after every event. Gzip with one `node:zlib` compressor per stream and `Z_SYNC_FLUSH`, as `stream` does in Step 1.

**Accepting gzip only.**

```ts
const text = await new Response(request.body?.pipeThrough(new DecompressionStream("gzip"))).text();
```

React Native clients send plain JSON without `Content-Encoding`, so every push they make fails. `DecompressionStream` also has no size limit, so a small gzip body can expand without bound. Read `Content-Encoding` and gunzip with `maxOutputLength`, as `push` does in Step 1.

**Keeping a serverless server's state in memory only.**

```ts
export const { stream: GET, push: POST } = createSyncRoutes(new Store(schema));
```

Each instance holds its own store, so a push handled by one instance never reaches clients streaming from another, and a cold start begins empty. Attach `RedisConnector` or a Durable Object as in Step 2.

**Overwriting stored state instead of merging it.**

```ts
await redis.hset("todos", codec.decode("entries", body.toString()).entries);
```

That makes the server a relay. A late or stale push overwrites a newer root, and a client on an older schema erases fields that only newer clients write. Merge every push into the store with `store.merge`, and let the connector write the merged state, as in Step 2.

## Full API

Read `node_modules/@goodstate/sse-connector/README.md`, and `node_modules/@goodstate/redis-connector/README.md`, `node_modules/@goodstate/durable-object-connector/README.md` or `node_modules/@goodstate/file-system-connector/README.md` for the store you persist to.
