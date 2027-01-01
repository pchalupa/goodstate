# @goodstate/sse-connector

## 16.0.0

### Patch Changes

- af521bb: The package's agent skills now name `@goodstate/file-system-connector` as the way to persist a store to a file.
- fceb0c2: Shortens API summaries in editor hovers so examples and usage constraints are easier to find.
- 3e9441d: The README now starts with installation steps and a usage example you can try in your project.
- Updated dependencies [3eaa37a]
- Updated dependencies [3eaa37a]
- Updated dependencies [af521bb]
- Updated dependencies [af521bb]
- Updated dependencies [fceb0c2]
- Updated dependencies [3e9441d]
- Updated dependencies [bfc80b5]
  - @goodstate/guards@16.0.0
  - @goodstate/sync-engine@16.0.0
  - @goodstate/observable@16.0.0

## 15.0.0

### Patch Changes

- @goodstate/guards@15.0.0
  - @goodstate/observable@15.0.0
  - @goodstate/sync-engine@15.0.0

## 14.0.0

### Major Changes

- 609b395: Private class members are now JavaScript `#private` fields, so internal state is no longer reachable through bracket access such as `store["root"]`, and it no longer shows up in `Object.keys` or spreads of class instances.

  If you wrap Goodstate instances in a Proxy-based reactivity library such as Vue's `reactive` or MobX's `observable`, their methods now throw a `TypeError`. Opt them out of proxying instead, for example with Vue's `markRaw(store)`.

### Minor Changes

- 609b395: When the stream closes for good before its first `snapshot`, `SseConnector` now rejects with `SseSubscribeError` instead of a plain `Error`. It extends `SseConnectorError`. Import it from `@goodstate/sse-connector/errors/sse-subscribe-error`.

### Patch Changes

- a58ae84: Rewrite the doc comments of every public export, so editor hovers explain what it does, which errors it throws and its defaults, and show an example that starts with its import.
- Updated dependencies [609b395]
- Updated dependencies [a58ae84]
  - @goodstate/observable@14.0.0
  - @goodstate/sync-engine@14.0.0
  - @goodstate/guards@14.0.0

## 13.2.0

### Minor Changes

- 0ad428f: Ship agent skills with the package, so coding agents learn to use Goodstate from the version you install. The Agent skills section of the [Goodstate README](https://github.com/pchalupa/goodstate#agent-skills) shows how to link them for your package manager and agent.

### Patch Changes

- Updated dependencies [0ad428f]
  - @goodstate/sync-engine@13.2.0
  - @goodstate/guards@13.2.0
  - @goodstate/observable@13.2.0

## 13.1.0

### Patch Changes

- Updated dependencies [63db6d6]
  - @goodstate/guards@13.1.0
  - @goodstate/observable@13.1.0
  - @goodstate/sync-engine@13.1.0

## 13.0.0

### Major Changes

- 13c1741: `SseConnector` now gzips each push and sends it with `Content-Encoding: gzip`, or plain JSON where `CompressionStream` is missing. Servers have to accept both. Decode gzip pushes before upgrading clients, for example with `zlib.gunzip` from `node:zlib`.
- 13c1741: `SseConnector` speaks its own message format. The stream sends a `snapshot` event with the full state first and after every reconnect, `entries` events with the roots a change touched, and `failure` events with `{ code, message, fatal }`, which surface as the new `SseStreamError`. Both the stream and pushes carry a `client` query parameter, so a server can skip sending a client the changes its own push caused. A push's body is the data of an `entries` event, and a push's error answer may be the data of a `failure` event, whose `code` `SsePushError` exposes. Servers have to send `snapshot` instead of the first `entries` event. Servers can import the message types and `SseCodec`, which encodes and decodes these messages on the stream and in pushes and names the `client` parameter as `SseCodec.queryParams.client`, from `@goodstate/sse-connector/sse-codec`. Malformed events and pushes raise `SseMessageMalformedError`.

### Minor Changes

- 13c1741: Add a static `is` guard to every error class, so `BackupMalformedError.is(error)` narrows a caught value without `instanceof`.

### Patch Changes

- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
  - @goodstate/guards@13.0.0
  - @goodstate/sync-engine@13.0.0
  - @goodstate/observable@13.0.0

## 12.0.0

### Patch Changes

- b85b326: Every package now declares `"sideEffects": false`, so bundlers such as webpack can drop the modules you don't import.
- Updated dependencies [b85b326]
- Updated dependencies [b85b326]
  - @goodstate/guards@12.0.0
  - @goodstate/observable@12.0.0
  - @goodstate/sync-engine@12.0.0

## 11.1.1

### Patch Changes

- @goodstate/guards@11.1.1
  - @goodstate/observable@11.1.1
  - @goodstate/sync-engine@11.1.1

## 11.1.0

### Patch Changes

- @goodstate/guards@11.1.0
  - @goodstate/observable@11.1.0
  - @goodstate/sync-engine@11.1.0

## 11.0.1

### Patch Changes

- @goodstate/guards@11.0.1
  - @goodstate/observable@11.0.1
  - @goodstate/sync-engine@11.0.1

## 11.0.0

### Patch Changes

- @goodstate/sync-engine@11.0.0
  - @goodstate/guards@11.0.0
  - @goodstate/observable@11.0.0

## 10.0.1

### Patch Changes

- @goodstate/guards@10.0.1
  - @goodstate/observable@10.0.1
  - @goodstate/sync-engine@10.0.1

## 10.0.0

### Major Changes

- ace5eea: The package is renamed from `-sync` to `-connector`, because it exports a connector that you pass to a `SyncEngine` from `@goodstate/sync-engine`, instead of syncing a store by itself.

  | Before                          | After                                |
  | ------------------------------- | ------------------------------------ |
  | `@goodstate/broadcast-sync`     | `@goodstate/broadcast-connector`     |
  | `@goodstate/indexdb-sync`       | `@goodstate/indexdb-connector`       |
  | `@goodstate/local-storage-sync` | `@goodstate/local-storage-connector` |
  | `@goodstate/sse-sync`           | `@goodstate/sse-connector`           |

  Replace the old package in your dependencies and update your imports. The exports and entry points don't change otherwise. The `-sync` packages get no further releases.

- ace5eea: The package now ships `SseConnector`, a connector for a `SyncEngine` from `@goodstate/sync-engine`. `SseSync` is removed, and the protocol is new, so upgrade clients and servers together.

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

### Minor Changes

- ace5eea: A failed push now throws `SsePushError` with the response `status`, so error listeners can tell it apart. It extends `SseConnectorError`, the base class of the package's errors. Import them from `@goodstate/sse-connector/errors/sse-push-error` and `@goodstate/sse-connector/errors/sse-connector-error`.

### Patch Changes

- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
- Updated dependencies [ace5eea]
  - @goodstate/sync-engine@10.0.0
  - @goodstate/guards@10.0.0
  - @goodstate/observable@10.0.0

## 9.0.0

### Patch Changes

- @goodstate/sync-engine@9.0.0
  - @goodstate/guards@9.0.0
  - @goodstate/observable@9.0.0

## 8.0.0

### Patch Changes

- 2c4d26a: `SseSync` now rejects a push that the server answers with an error status, so the error reaches `onError` the same way as any other failed push.
- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
  - @goodstate/observable@8.0.0
  - @goodstate/sync-engine@8.0.0
  - @goodstate/guards@8.0.0

## 7.0.3

### Patch Changes

- @goodstate/guards@7.0.3
  - @goodstate/observable@7.0.3
  - @goodstate/sync-engine@7.0.3

## 7.0.2

### Patch Changes

- 089a06c: Releases are now built and published by GitHub Actions with a provenance attestation, so npm shows which commit and workflow a version came from. Nothing in the API changed.
- Updated dependencies [089a06c]
  - @goodstate/guards@7.0.2
  - @goodstate/observable@7.0.2
  - @goodstate/sync-engine@7.0.2

## 7.0.1

### Patch Changes

- 60eb15a: All `@goodstate/*` packages now share one version number and are released together. Install the same version of every `@goodstate/*` package you use. Nothing in the API changed.
- Updated dependencies [60eb15a]
  - @goodstate/guards@7.0.1
  - @goodstate/observable@7.0.1
  - @goodstate/sync-engine@7.0.1

## 5.0.0

### Major Changes

- a91d14d: The package scope is now `@goodstate`. Replace `@nn/` with `@goodstate/` in your dependencies and imports. Nothing else in the API changed.

### Patch Changes

- Updated dependencies [a91d14d]
  - @goodstate/observable@4.0.0
  - @goodstate/sync-engine@7.0.0
  - @goodstate/guards@0.5.0

## 4.0.0

### Major Changes

- a2f189c: The engine's constructor takes any `Replica` from `@nn/sync-engine/replica` instead of a `Store`, and the package no longer depends on `@nn/store` or `@nn/entities` at runtime. Passing a `Store` works as before. Subclasses read the synced object from `this.replica` instead of `this.store`.

### Patch Changes

- Updated dependencies [a2f189c]
  - @nn/sync-engine@6.0.0

## 3.1.4

### Patch Changes

- Updated dependencies [79bcd03]
  - @nn/store@5.0.0
  - @nn/sync-engine@5.0.1

## 3.1.3

### Patch Changes

- Updated dependencies [9f2f4be]
  - @nn/sync-engine@5.0.0

## 3.1.2

### Patch Changes

- Updated dependencies [ac071bc]
- Updated dependencies [ac071bc]
- Updated dependencies [ac071bc]
  - @nn/store@4.0.0
  - @nn/entities@4.2.0
  - @nn/sync-engine@4.1.2

## 3.1.1

### Patch Changes

- Updated dependencies [be7c2b2]
- Updated dependencies [be7c2b2]
  - @nn/store@3.1.2
  - @nn/entities@4.0.0
  - @nn/sync-engine@4.1.1

## 3.1.0

### Minor Changes

- 23da839: Ship compiled ES modules with type declarations and source maps from `dist`, so the package works without compiling TypeScript from `node_modules`.

  Import paths stay the same.

### Patch Changes

- 23da839: Depend on other `@nn/*` packages through caret ranges instead of exact versions, so compatible releases share one installed copy instead of duplicating it.
- Updated dependencies [23da839]
- Updated dependencies [23da839]
- Updated dependencies [63c2cc2]
- Updated dependencies [63c2cc2]
  - @nn/entities@3.1.0
  - @nn/guards@0.4.0
  - @nn/observable@3.1.0
  - @nn/store@3.1.0
  - @nn/sync-engine@4.1.0

## 3.0.0

### Major Changes

- bd887fa: Sync engines stop with `dispose()` instead of `detach()`, since nothing attaches them anymore.

  - `sync.detach()` becomes `sync.dispose()`, and `sync.detached` becomes `sync.disposed`.
  - `SyncState.Detached` becomes `SyncState.Disposed`, and its value changes from `"detached"` to `"disposed"`.

  Custom engines that extend `SyncEngine` call `this.session.reopen()` instead of `this.session.reconnect()` to close and open a connected transport again. It still does nothing unless the engine is connected.

### Patch Changes

- 8abc710: Point `homepage` and `repository` to each package's own directory, so npm links open the right README and source.
- 8abc710: Document installation, requirements, and usage in the package README.
- Updated dependencies [bd887fa]
- Updated dependencies [8abc710]
- Updated dependencies [8abc710]
  - @nn/sync-engine@4.0.0
  - @nn/entities@3.0.1
  - @nn/guards@0.3.1
  - @nn/observable@3.0.2
  - @nn/store@3.0.1

## 2.0.0

### Major Changes

- 5d1e50e: Replace static `attach()` factories with public constructors and explicit `connect()` calls. Engines stay idle after construction, so listeners can be registered before synchronization starts. IndexedDB and Broadcast constructors keep `"nn-default"` as the default database or channel name.

  Replace `const sync = Engine.attach(store, options)` with:

  ```ts
  const sync = new Engine(store, options);

  sync.connect();
  ```

- 5d1e50e: Sync engines expose their connection lifecycle and failures directly, through `onStateChange` and `onError`, instead of `session` and `delegate`.

  - `sync.session.retry()` and `sync.session.detach()` become `sync.retry()` and `sync.detach()`. `sync.session.state`, `connected`, `disconnected` and the other state flags become `sync.state`, `sync.connected` and so on.
  - `sync.session.changes.subscribe(listener)` becomes `sync.onStateChange(listener)`.
  - `sync.delegate = { syncEngineDidFail: (engine, error) => … }` becomes `sync.onError((error) => …)`. Any number of listeners can subscribe, at any time. With none, failures are dropped.
  - `SessionState` is exported as `SyncState`, and `SyncEngineDelegate` is removed.

  Custom engines that extend `SyncEngine` still drive `this.session`, which is now protected. They report failures with `this.errors.notify(error)` instead of `this.delegate?.syncEngineDidFail(this, error)`.

### Patch Changes

- Updated dependencies [5d1e50e]
- Updated dependencies [5d1e50e]
- Updated dependencies [5d1e50e]
- Updated dependencies [5d1e50e]
  - @nn/sync-engine@3.0.0
  - @nn/observable@3.0.1
  - @nn/store@3.0.0

## 1.1.0

### Minor Changes

- 00486d7: When the browser closes the event stream for good, for example after a proxy answers with a 502, the engine disconnects instead of reopening after three seconds, and stays disconnected until the app calls `session.retry()`. A server that is down no longer receives a retry from every client on a fixed schedule.

  The engine doesn't listen for the store or browser events, so it runs unchanged in Node. To recover, call `session.retry()` from the signals your runtime has, such as an edit, the network coming back, or the user returning:

  ```ts
  const sync = SseSync.attach(store, url);

  store.changes.subscribe(() => sync.session.retry());
  addEventListener("online", () => sync.session.retry());
  document.addEventListener("visibilitychange", () => {
  	if (document.visibilityState === "visible") sync.session.retry();
  });
  ```

  `session.retry()` does nothing unless the engine is disconnected. A failed first connection, such as a stream refused before its first event or a first event that can't be read, is retried the same way. Every retry merges a fresh snapshot and pushes every field, so edits made while disconnected reach the server.

### Patch Changes

- Updated dependencies [00486d7]
  - @nn/sync-engine@2.1.0

## 1.0.0

### Major Changes

- dbd5b8a: Adds `SseSync`, a sync engine that keeps a store in sync with a server over [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events). The server exposes `GET /subscribe`, an event stream whose first event holds every stored field and whose later events hold the fields each push changed, and `POST /push`, which takes the changed fields. Every event's `data` is a JSON object of encoded fields.

  Attach it with `SseSync.attach(store, url)`, where `url` is a `URL`. It returns the engine right away and connects in the background: the engine opens the event stream, merges the first event into the store, pushes every field, and then pushes each field that changes. Edits made before the first event arrives are pushed once it does. Each later event is merged as it arrives, and a reconnect brings a fresh snapshot. If the browser closes the stream for good, for example after an error response on reconnect, the engine reconnects after three seconds and pushes every field again. Call `sync.session.detach()` to stop syncing and close the stream.

  ```ts
  import { IndexDbSync } from "@nn/indexdb-sync";
  import { SseSync } from "@nn/sse-sync";

  IndexDbSync.attach(store);
  SseSync.attach(store, new URL("https://example.com/api"));
  ```

  Endpoints resolve under the URL's path, so `https://example.com/api` subscribes to `https://example.com/api/subscribe`.

  While the browser retries the stream before the first event, the engine keeps waiting. If the browser closes the stream before the first event, or the first event isn't a JSON object of encoded fields, the failure is reported to `delegate.syncEngineDidFail`, the engine disconnects, and the store keeps working locally.

  `SseSync` doesn't queue writes. A failed push is reported to `delegate.syncEngineDidFail` and dropped, so an edit made while the server is unreachable reaches it when that field changes again or the engine reconnects. The server is expected to store each field as it arrives; merging happens in the clients.

### Patch Changes

- Updated dependencies [dbd5b8a]
- Updated dependencies [dbd5b8a]
- Updated dependencies [dbd5b8a]
- Updated dependencies [a36eeaf]
- Updated dependencies [a36eeaf]
- Updated dependencies [dbd5b8a]
  - @nn/guards@0.3.0
  - @nn/store@2.1.0
  - @nn/sync-engine@2.0.0
