# @goodstate/sse-connector

Sync a store with a server over [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events) and HTTP POST.

## Installation

Use a server with the same schema and [both endpoints](#server-endpoints). The client needs a global `EventSource`. In Node.js, use `--experimental-eventsource`.

```sh
npm install @goodstate/sse-connector @goodstate/sync-engine @goodstate/store
```

## Usage

Use the [store exported from `store.ts`](https://github.com/pchalupa/goodstate/tree/main/packages/store#usage). This browser example connects to `/sync` on the app's origin. In Node.js, supply an absolute URL.

```ts
import { SseConnector } from "@goodstate/sse-connector";
import { SyncEngine } from "@goodstate/sync-engine";

import { store } from "./store";

const remote = new SyncEngine(store, new SseConnector(new URL("/sync", location.origin)));

remote.onError((error) => console.error(error));
remote.connect();
```

`await remote.ready()` waits for the first snapshot. `EventSource` reopens dropped streams. If the engine reaches `disconnected`, call `remote.retry()`.

## Server endpoints

Serve both methods at one URL. Each connector sends the same random `client` query parameter on both requests. See [both Hono handlers](https://github.com/pchalupa/goodstate/blob/main/examples/server/src/server.ts).

### GET /sync

Send a `snapshot` first on every connection. In a Hono SSE handler, write the server store to the open `stream`.

```ts
import { SseCodec } from "@goodstate/sse-connector/sse-codec";

const codec = new SseCodec();

await stream.writeSSE(codec.encode({ kind: "snapshot", entries: store.encode().data }));
```

- Send `entries` events with `store.encode(roots).data` on changes. Skip pushes from this stream's `client`.
- Send a `failure` event for errors. A fatal failure closes the connection.
- Flush after each event, including compressed streams. `CompressionStream` and Hono's `compress` middleware cannot flush individual events.

### POST /sync

Accept both plain JSON and gzip. Clients gzip the request when `CompressionStream` is available.

In a Node.js handler with a Fetch `request`, limit decompressed output before merging. This example caps it at 32 MiB.

```ts
import { promisify } from "node:util";
import { gunzip } from "node:zlib";

import { SseCodec } from "@goodstate/sse-connector/sse-codec";

const codec = new SseCodec();
let body = Buffer.from(await request.arrayBuffer());

if (request.headers.get("Content-Encoding")?.toLowerCase() === "gzip") {
	body = await promisify(gunzip)(body, { maxOutputLength: 32 * 1024 * 1024 });
}

store.merge(codec.decode("entries", body.toString()).entries);
```

Return a `2xx` status on success. On failure, return an error status and the JSON `data` of a `failure` message.

[Agent skill](https://github.com/pchalupa/goodstate#agent-skills) · `goodstate-server`
