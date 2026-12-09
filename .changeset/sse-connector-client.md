---
"@goodstate/sse-connector": major
---

The package now ships `SseConnector`, a connector for a `SyncEngine` from `@goodstate/sync-engine`. `SseSync` is removed, and the protocol is new, so upgrade clients and servers together.

Install `@goodstate/sync-engine` next to this package, and replace `new SseSync(store, url)` with `new SyncEngine(store, new SseConnector(url))`:

```ts
// Before
import { SseSync } from "@goodstate/sse-sync";

const remote = new SseSync(store, new URL("https://example.com/sync"));

// After
import { SseConnector } from "@goodstate/sse-connector";
import { SyncEngine } from "@goodstate/sync-engine";

const remote = new SyncEngine(store, new SseConnector(new URL("https://example.com/sync")));
```

The connector still reads the stream with `EventSource`. When `EventSource` reconnects a dropped stream by itself, the engine now pushes its full state again. Closing the connection aborts pushes in flight, so a stalled `POST` doesn't hold up the next connection.

The protocol moves to one URL. Before, the client called `GET <url>/subscribe` for unnamed events and `POST <url>/push` per change. Now:

- `GET <url>` streams events named `entries`. The first carries every root, and each later one carries the roots one server change touched.
- `POST <url>` takes a JSON object of entries keyed by root name. Any `2xx` status accepts it.

The package has no server half, so change your server to match. Keep a `Store` on the server and serve both routes from it, so the server merges what clients push and no longer relays it:

- On `GET`, send `store.encode().data` as the first `entries` event, then every object `store.onChange` passes you. Stop listening when the client leaves.
- Send a comment line such as `: ping` every few seconds, so proxies and hosts don't drop a quiet stream.
- On `POST`, pass the body to `store.merge`.

On serverless platforms, end each stream a little before the function's time limit. The client reconnects by itself. `examples/server` in the repository is a working server on Hono.
