# @goodstate/sse-connector

Connector that keeps a store in sync with a server over [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events).

The package ships the `goodstate-server` agent skill in `skills/goodstate-server`, which teaches coding agents to add the two sync routes to an existing backend and keep the server's store in Redis or a Durable Object.

## Installation

```sh
npm install @goodstate/sse-connector @goodstate/sync-engine @goodstate/store
```

## Usage

```ts
import { SseConnector } from "@goodstate/sse-connector";
import { SyncEngine } from "@goodstate/sync-engine";

const remote = new SyncEngine(store, new SseConnector(new URL("https://example.com/sync")));

remote.onError((error) => console.error(error));
remote.connect();
```

The connector uses the global `EventSource`, which reconnects a dropped stream by itself. In Node, run with `--experimental-eventsource`.

### Server endpoints

The connector talks to one URL and adds a `client` query parameter, a random id per connector, to both requests:

- `GET` streams a `snapshot` event first and after every reconnect, then an `entries` event per change. Skip a change caused by a push from the same `client`. A `failure` event reports an error, and a fatal one ends the connection.
- `POST` receives an `entries` message and answers with a `2xx` status, or with an error status and a `failure` message. The connector gzips the body with [`CompressionStream`](https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream) and sends `Content-Encoding: gzip`, or sends plain JSON where `CompressionStream` is missing, as in React Native's Hermes, so the server has to accept both.

`SseCodec` from `@goodstate/sse-connector/sse-codec` encodes and decodes these messages:

```ts
import { SseCodec } from "@goodstate/sse-connector/sse-codec";

const codec = new SseCodec();

await stream.writeSSE(codec.encode({ kind: "snapshot", entries: store.encode().data }));

let body = request.body;

if (body && request.headers.get("Content-Encoding") === "gzip") {
	body = body.pipeThrough(new DecompressionStream("gzip"));
}

store.merge(codec.decode("entries", await new Response(body).text()).entries);
```

`DecompressionStream` doesn't limit how large a push decodes to. The example server gunzips with `zlib.gunzip` from `node:zlib` and its `maxOutputLength` instead.

The server may compress the stream with any `Content-Encoding` the client accepts, as long as it flushes after every event. `CompressionStream` and Hono's [`compress`](https://hono.dev/docs/middleware/builtin/compress) can't flush, so don't use them for the stream.

[`examples/server`](https://github.com/pchalupa/goodstate/tree/main/examples/server) serves both from a `Store` with [Hono](https://hono.dev).
