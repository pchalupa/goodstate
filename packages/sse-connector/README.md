# @goodstate/sse-connector

Connector that keeps a store in sync with a server over [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events).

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

The connector talks to one URL:

- `GET` streams server-sent events named `entries`. Each event's data is a JSON object of encoded entries keyed by root name. The first event carries the full state, and each later one carries the roots a change touched.
- `POST` receives a JSON object of changed entries keyed by root name and answers with a `2xx` status. The connector gzips the body with [`CompressionStream`](https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream) and sends `Content-Encoding: gzip`, or sends plain JSON where `CompressionStream` is missing, as in React Native's Hermes, so the server has to accept both.

The server may compress the stream with any `Content-Encoding` the client accepts, as long as it flushes after every event. `CompressionStream` and Hono's [`compress`](https://hono.dev/docs/middleware/builtin/compress) can't flush, so don't use them for the stream.

[`examples/server`](https://github.com/pchalupa/goodstate/tree/main/examples/server) serves both from a `Store` with [Hono](https://hono.dev).
