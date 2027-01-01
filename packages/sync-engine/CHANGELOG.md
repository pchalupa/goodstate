# @goodstate/sync-engine

## 16.0.0

### Major Changes

- af521bb: `SyncEngine.flush()` now waits only for changes made before it. Before, it also waited for changes made while it waited, so under steady changes it didn't finish until they paused.

  When you shut down, stop making changes before the last `flush()`. A change made while it waits can get lost:

  ```ts
  clearInterval(timer); // or whatever makes your changes
  await sync.flush();
  sync.dispose();
  ```

  Don't call `flush()` or change the store right in an `onError` listener. Both now send the failed roots again at once, and that can repeat for as long as sending fails. Wait first, for example with `setTimeout`.

  `flush()` also rejects at other times:

  - When its batch fails, it rejects right away, even if newer changes wait to go out. Before, it waited until the roots went out again with those.
  - When a batch that was already in flight fails, it sends that batch's roots once more and settles with the second attempt. Before, it rejected with the first error.
  - When the connection closes and the batch in flight fails, it rejects with `SyncEngineNotConnectedError`. Before, it rejected with the connector's error.
  - When the engine reconnects before the changes go out, it rejects with `SyncEngineNotConnectedError` if the engine isn't connected again by then. Before, it could resolve although the changes weren't delivered yet.

  The engine no longer forgets a failed batch when an `onError` listener throws. Its roots stay pending and go out with the next batch.

- bfc80b5: `SyncEngine` now encodes a root when it sends it, so edits made during a slow request are encoded once instead of once each. Several engines on one store no longer share an encoding, so each encodes the changed roots itself.

  The `Replica` interface changed for this: `onChange` passes the names of the changed roots, and `encode` takes the names of the roots to return. If you pass a `Store`, upgrade `@goodstate/store` to the same version. If you wrote your own `Replica`, report names and return only the entries the engine asks for:

  ```ts
  // Before
  encode: () => ({ data: entries }),
  onChange: (listener) => changes.subscribe((changed) => listener(changed)),

  // After
  encode: (roots) => ({ data: Object.fromEntries(roots.map((root) => [root, entries[root]])) }),
  onChange: (listener) => changes.subscribe((changed) => listener(Object.keys(changed))),
  ```

### Patch Changes

- af521bb: The package's agent skills now name `@goodstate/file-system-connector` as the way to persist a store to a file.
- fceb0c2: Shortens API summaries in editor hovers so examples and usage constraints are easier to find.
- 3e9441d: The README now starts with installation steps and a usage example you can try in your project.
- Updated dependencies [bfc80b5]
- Updated dependencies [af521bb]
- Updated dependencies [fceb0c2]
- Updated dependencies [3e9441d]
  - @goodstate/queue@16.0.0
  - @goodstate/observable@16.0.0

## 15.0.0

### Patch Changes

- @goodstate/observable@15.0.0

## 14.0.0

### Major Changes

- 609b395: Private class members are now JavaScript `#private` fields, so internal state is no longer reachable through bracket access such as `store["root"]`, and it no longer shows up in `Object.keys` or spreads of class instances.

  If you wrap Goodstate instances in a Proxy-based reactivity library such as Vue's `reactive` or MobX's `observable`, their methods now throw a `TypeError`. Opt them out of proxying instead, for example with Vue's `markRaw(store)`.

### Patch Changes

- a58ae84: Rewrite the doc comments of every public export, so editor hovers explain what it does, which errors it throws and its defaults, and show an example that starts with its import.
- Updated dependencies [609b395]
- Updated dependencies [a58ae84]
  - @goodstate/observable@14.0.0

## 13.2.0

### Minor Changes

- 0ad428f: Ship agent skills with the package, so coding agents learn to use Goodstate from the version you install. The Agent skills section of the [Goodstate README](https://github.com/pchalupa/goodstate#agent-skills) shows how to link them for your package manager and agent.

### Patch Changes

- @goodstate/observable@13.2.0

## 13.1.0

### Patch Changes

- @goodstate/observable@13.1.0

## 13.0.0

### Minor Changes

- 13c1741: Add a static `is` guard to every error class, so `BackupMalformedError.is(error)` narrows a caught value without `instanceof`.

### Patch Changes

- @goodstate/observable@13.0.0

## 12.0.0

### Patch Changes

- b85b326: Every package now declares `"sideEffects": false`, so bundlers such as webpack can drop the modules you don't import.
- Updated dependencies [b85b326]
  - @goodstate/observable@12.0.0

## 11.1.1

### Patch Changes

- @goodstate/observable@11.1.1

## 11.1.0

### Patch Changes

- @goodstate/observable@11.1.0

## 11.0.1

### Patch Changes

- @goodstate/observable@11.0.1

## 11.0.0

### Patch Changes

- @goodstate/observable@11.0.0

## 10.0.1

### Patch Changes

- @goodstate/observable@10.0.1

## 10.0.0

### Major Changes

- ace5eea: `SyncEngine` sends one batch of entries per change, and `Replica.merge(entries)` replaces `merge(name, value)`.

  On connect, the engine sends `encode().data` as one batch. After that, it sends one batch per `onChange` notification with the entries that change touched. A rejected send goes to `onError` once for the whole batch. Received entries that the schema declares are merged with one `merge` call.

  A custom `Replica` implements `merge(entries)` and applies the batch as one change. A `Store` from `@goodstate/store` already does.

- ace5eea: `SyncEngine` is now one concrete class that takes a replica and a `Connector`, so syncing with a new kind of storage or wire means writing a connector that moves batches of encoded entries instead of a whole engine.

  ```ts
  import { SyncEngine } from "@goodstate/sync-engine";

  const remote = new SyncEngine(store, connector);

  remote.onError((error) => console.error(error));
  remote.connect();
  ```

  The new `@goodstate/sync-engine/connector` entry point exports the `Connector` and `ConnectorDelegate` interfaces and the `Entries` type, a batch of encoded entries keyed by root name. `open(signal, roots)` receives the names of the replica's roots, hands any initial state to `connectorDidReceive` and then resolves. The engine merges what the connector receives in one change, sends the full state on connect and one batch per change after that, pushes the full state again on `connectorDidReconnect`, reports `connectorDidFail` and batches that can't be decoded to `onError`, and disconnects on `connectorDidClose`.

  `SyncEngine` can no longer be extended: the `open`, `close`, `push` and `pull` hooks, `receive`, and the protected `session`, `errors` and `replica` are gone. Move a custom engine's code into a `Connector`:

  - `open(signal)` and `pull(name)` become `open(signal, roots)`, which reads every root and hands the saved state to `connectorDidReceive` in one batch before it resolves.
  - `push(name, entry)` becomes `send(entries)`, which receives every changed root in one batch keyed by root name, and `close()` stays `close()`.
  - `this.receive(entries)` becomes `this.delegate?.connectorDidReceive(entries)`.
  - `this.session.drop()` becomes `this.delegate?.connectorDidClose()`.
  - `this.session.reopen()` becomes reloading the state, handing it to `connectorDidReceive`, then calling `this.delegate?.connectorDidReconnect()`.

  ```ts
  // Before
  class FileSync extends SyncEngine {
  	protected async open(): Promise<void> {}
  	protected close(): void {}
  	protected pull(name: string): Promise<unknown> {
  		return files.read(name);
  	}
  	protected push(name: string, entry: unknown): Promise<void> {
  		return files.write(name, entry);
  	}
  }

  const sync = new FileSync(store);

  // After
  class FileConnector implements Connector {
  	public delegate?: ConnectorDelegate;

  	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
  		const saved: Record<string, unknown> = {};

  		for (const name of roots) {
  			const entry = await files.read(name);

  			if (entry !== undefined) saved[name] = entry;
  		}

  		if (!signal.aborted) this.delegate?.connectorDidReceive(saved);
  	}
  	public async send(entries: Entries): Promise<void> {
  		for (const [name, entry] of Object.entries(entries)) await files.write(name, entry);
  	}
  	public close(): void {}
  }

  const sync = new SyncEngine(store, new FileConnector());
  ```

### Minor Changes

- ace5eea: `SyncEngine.flush()` resolves once every pending root has been delivered, so a server can acknowledge a write only after it's stored. It also waits for changes made while it waits and resends roots left from an earlier failure.

  ```ts
  store.merge(entries);
  await sync.flush();
  ```

  It rejects when a batch fails and nothing newer is queued, when the connection closes before the pending roots are delivered and the engine hasn't connected again by the time the batch in flight settles, and right away with a `SyncEngineNotConnectedError` when the engine isn't connected. `SyncEngineNotConnectedError` extends `SyncEngineError`, the new base class of the engine's errors, and both are exported from `@goodstate/sync-engine/errors/*`.

- ace5eea: `SyncEngine` sends one batch at a time and keeps the roots of a rejected batch, so an edit whose push failed reaches the peer without a reconnect.

  Changes made in the same tick, or while a batch is in flight, go out together as the next batch, keeping only each root's latest entry. A rejected batch still goes to `onError` once. Its roots go out with the next change, `connectorDidReconnect`, `flush()` or a new connection. Nothing retries on a timer.

  The engine never calls `Connector.send` while an earlier batch is unsettled, so a connector over storage that doesn't merge no longer needs to order its own writes. In return, `Connector.close()` should make a send in flight settle, for example by aborting its request, because the next connection's sends wait for it. A batch that fails while the engine isn't connected isn't reported.

  `Connector.send` is now called on the microtask after a change instead of inside `store.mutate`, so code that checks for a send right after a change has to await first, for example with `flush()`.

- ace5eea: `SyncEngine` has a `reconnect()` method that replaces the current connection with a new one, so an app can recover a connection that the engine still reports as connected, such as one whose stream stays open while pushes fail.

  A connected engine closes its connector, opens it again, merges the initial state and pushes the full state. A disconnected engine connects again, as with `retry()`. An idle, connecting or disposed engine ignores the call.

  ```ts
  addEventListener("online", () => remote.reconnect());
  ```

  A rejected push goes out again with the next change or `flush()`. When no later change comes, call `reconnect()` after a delay from `onError`, since reconnecting at once loops against a peer that rejects every push.

- ace5eea: `SyncEngine` is generic over its connector and exposes it as `connector`, typed as the one you pass in.

  ```ts
  const remote = new SyncEngine(store, new SseConnector(url));

  remote.connector; // SseConnector
  ```

### Patch Changes

- @goodstate/observable@10.0.0

## 9.0.0

### Patch Changes

- @goodstate/observable@9.0.0

## 8.0.0

### Minor Changes

- 2c4d26a: Adds `ready()` to wait until a sync engine has connected and merged its initial state, for code without a reactive UI such as scripts, server rendering or a plain page script.

  ```ts
  sync.connect();
  await sync.ready();
  ```

  `ready()` rejects when the connection attempt fails, and the error still goes to `onError`. It rejects with an `AbortError` once the engine is disposed. Pass a `signal` to stop waiting:

  ```ts
  await sync.ready({ signal: AbortSignal.timeout(5_000) });
  ```

### Patch Changes

- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
  - @goodstate/observable@8.0.0

## 7.0.3

### Patch Changes

- @goodstate/observable@7.0.3

## 7.0.2

### Patch Changes

- 089a06c: Releases are now built and published by GitHub Actions with a provenance attestation, so npm shows which commit and workflow a version came from. Nothing in the API changed.
- Updated dependencies [089a06c]
  - @goodstate/observable@7.0.2

## 7.0.1

### Patch Changes

- 60eb15a: All `@goodstate/*` packages now share one version number and are released together. Install the same version of every `@goodstate/*` package you use. Nothing in the API changed.
- Updated dependencies [60eb15a]
  - @goodstate/observable@7.0.1

## 7.0.0

### Major Changes

- a91d14d: The package scope is now `@goodstate`. Replace `@nn/` with `@goodstate/` in your dependencies and imports. Nothing else in the API changed.

### Patch Changes

- Updated dependencies [a91d14d]
  - @goodstate/observable@4.0.0

## 6.0.0

### Major Changes

- a2f189c: `SyncEngine` syncs any object that matches the new `Replica` interface, exported from `@nn/sync-engine/replica`, instead of requiring a `Store`, so the package no longer depends on `@nn/store` or `@nn/entities`. A `Store` already matches `Replica`, so `new MySync(store)` works as before.

  Subclasses read the synced object from `this.replica` instead of `this.store`. `push(name, entry)` now types `entry` as `unknown`, because the engine treats entries as opaque. An override that still declares `entry: Encoded` keeps compiling.

  `pull` results other than `undefined` are now merged, so a stored `0`, `false`, `""` or `null` is no longer skipped.

  ```ts
  // Before
  protected async open(): Promise<void> {
  	await this.connection.subscribe(Object.keys(this.store.schema.properties));
  }

  // After
  protected async open(): Promise<void> {
  	await this.connection.subscribe(Object.keys(this.replica.schema.properties));
  }
  ```

## 5.0.1

### Patch Changes

- Updated dependencies [79bcd03]
  - @nn/store@5.0.0

## 5.0.0

### Major Changes

- 9f2f4be: Remove the `SyncState` export. A sync engine's `state` and the value passed to `onStateChange` listeners are now plain strings: `"idle"`, `"connecting"`, `"connected"`, `"disconnected"` or `"disposed"`.

  Replace each `SyncState` member with its string, or use the engine's `idle`, `connecting`, `connected` and `disconnected` getters. To name the type, use `SyncEngine["state"]`.

  ```ts
  // Before
  import { SyncState } from "@nn/sync-engine";

  if (state === SyncState.Disconnected) sync.retry();

  // After
  if (state === "disconnected") sync.retry();
  ```

## 4.1.2

### Patch Changes

- Updated dependencies [ac071bc]
- Updated dependencies [ac071bc]
- Updated dependencies [ac071bc]
  - @nn/store@4.0.0
  - @nn/entities@4.2.0

## 4.1.1

### Patch Changes

- Updated dependencies [be7c2b2]
- Updated dependencies [be7c2b2]
  - @nn/store@3.1.2
  - @nn/entities@4.0.0

## 4.1.0

### Minor Changes

- 23da839: Ship compiled ES modules with type declarations and source maps from `dist`, so the package works without compiling TypeScript from `node_modules`.

  Import paths stay the same.

### Patch Changes

- 23da839: Depend on other `@nn/*` packages through caret ranges instead of exact versions, so compatible releases share one installed copy instead of duplicating it.
- 63c2cc2: Document the order in which a sync engine calls `open`, `pull` and `push`, how it handles errors, and which built-in engines to use as examples, in the package README.
- Updated dependencies [23da839]
- Updated dependencies [23da839]
- Updated dependencies [63c2cc2]
  - @nn/entities@3.1.0
  - @nn/observable@3.1.0
  - @nn/store@3.1.0

## 4.0.0

### Major Changes

- bd887fa: Sync engines stop with `dispose()` instead of `detach()`, since nothing attaches them anymore.

  - `sync.detach()` becomes `sync.dispose()`, and `sync.detached` becomes `sync.disposed`.
  - `SyncState.Detached` becomes `SyncState.Disposed`, and its value changes from `"detached"` to `"disposed"`.

  Custom engines that extend `SyncEngine` call `this.session.reopen()` instead of `this.session.reconnect()` to close and open a connected transport again. It still does nothing unless the engine is connected.

### Patch Changes

- 8abc710: Point `homepage` and `repository` to each package's own directory, so npm links open the right README and source.
- 8abc710: Document installation, requirements, and usage in the package README.
- Updated dependencies [8abc710]
- Updated dependencies [8abc710]
  - @nn/entities@3.0.1
  - @nn/observable@3.0.2
  - @nn/store@3.0.1

## 3.0.0

### Major Changes

- 5d1e50e: Sync engines expose their connection lifecycle and failures directly, through `onStateChange` and `onError`, instead of `session` and `delegate`.

  - `sync.session.retry()` and `sync.session.detach()` become `sync.retry()` and `sync.detach()`. `sync.session.state`, `connected`, `disconnected` and the other state flags become `sync.state`, `sync.connected` and so on.
  - `sync.session.changes.subscribe(listener)` becomes `sync.onStateChange(listener)`.
  - `sync.delegate = { syncEngineDidFail: (engine, error) => … }` becomes `sync.onError((error) => …)`. Any number of listeners can subscribe, at any time. With none, failures are dropped.
  - `SessionState` is exported as `SyncState`, and `SyncEngineDelegate` is removed.

  Custom engines that extend `SyncEngine` still drive `this.session`, which is now protected. They report failures with `this.errors.notify(error)` instead of `this.delegate?.syncEngineDidFail(this, error)`.

### Minor Changes

- 5d1e50e: Add public `connect()` so engines can be configured and observed before starting synchronization. It starts an idle engine without exposing its session. Retry and detachment behavior stays unchanged.

### Patch Changes

- Updated dependencies [5d1e50e]
- Updated dependencies [5d1e50e]
  - @nn/observable@3.0.1
  - @nn/store@3.0.0

## 2.1.0

### Minor Changes

- 00486d7: A disconnected engine can try again: `session.retry()` starts a new connection attempt from `disconnected` and does nothing in any other state. The attempt opens, pulls and pushes every field as the first connection does.

  `session.changes` notifies observers with the new state after each transition, once its effects have run, so an engine can react when it disconnects or connects. It doesn't deliver the current state on subscribe; read `session.state` for that. Observers must not throw. `SessionState` is now exported from `@nn/sync-engine`.

## 2.0.0

### Major Changes

- a36eeaf: A failed connection attempt is reported through `syncEngineDidFail`. After a failed attempt or a lost connection, the engine stays disconnected until `session.detach()` is called. A failed attempt no longer detaches the engine silently.

  `syncEngineDidFailToPush` is replaced by `syncEngineDidFail`, which reports a failed connection attempt and a rejected push. Rename the method on your delegate:

  ```ts
  // before
  sync.delegate = {
  	syncEngineDidFailToPush(syncEngine, error) {
  		console.error(error);
  	},
  };

  // after
  sync.delegate = {
  	syncEngineDidFail(syncEngine, error) {
  		console.error(error);
  	},
  };
  ```

  Every field is pushed when the engine connects, so edits made while the transport was opening reach it. A rejected push is reported and skipped; the field is pushed again on its next change.

  The protected `attach()` is removed. A subclass starts the connection with `this.session.connect()`, which returns nothing and connects in the background, so a static factory returns the engine right away. Until the connection is made, the store shows its default values, and edits made in the meantime are pushed once it connects.

  ```ts
  // before
  public static async attach(store: Store): Promise<MySync> {
  	const sync = new MySync(store);

  	await sync.attach();

  	return sync;
  }

  // after
  public static attach(store: Store): MySync {
  	const sync = new MySync(store);

  	sync.session.connect();

  	return sync;
  }
  ```

  `detach()` moves to the now public `session`. Call `sync.session.detach()` instead of `sync.detach()`.

  ```ts
  // before
  sync.detach();

  // after
  sync.session.detach();
  ```

  `session.detach()` is final. Calling `session.connect()` after `session.detach()` does nothing, so create a new engine to sync again. `close()` is called once after each `open()`, when the connection attempt fails or the connection ends, and is no longer called when `session.detach()` runs on an engine that never opened.

  `open(signal)` receives an `AbortSignal` that aborts when the connection ends, so a subclass can cancel a pending open. A subclass that implements `open()` without the signal still compiles. An `open()` that finishes after the signal aborts should release what it opened.

  A subclass whose transport closed but can be opened again calls `this.session.reconnect()`. A connected engine closes, then opens, pulls and pushes every field again. `reconnect()` does nothing unless the engine is connected, and a failed reconnect is reported like a failed attempt.

  A subclass reports that its transport dropped with `this.session.drop()`. The engine closes the connection and stops pushing. A lost connection isn't reported through `syncEngineDidFail`, so a subclass that wants the app to see the cause reports it itself.

### Minor Changes

- dbd5b8a: `pull(name)` is optional, so a subclass whose transport delivers the stored state through `receive()` while it opens, such as an event stream or a broadcast channel, no longer needs an empty `pull()`. An engine without `pull()` connects and pushes every field as soon as `open()` resolves. Subclasses that implement `pull()` keep working unchanged.

### Patch Changes

- Updated dependencies [a36eeaf]
  - @nn/store@2.1.0

## 1.0.0

### Major Changes

- b04e31b: Adds the abstract `SyncEngine` class that every sync engine extends.

  An engine implements only its transport: `open()`, `close()`, `pull(name)` and `push(name, entry)`. It starts by calling the protected `attach()`, for example from a static factory as `RepositorySync.attach()` does. `SyncEngine` then pushes every change the store reports and runs the bootstrap in the background. The bootstrap calls `open()`, then pulls each schema field and merges the stored value into the store. If `open()` or any `pull()` throws, the engine detaches itself.

  `push()` can run before `open()` finishes, because changes are pushed right away. Restored values are pushed back too, since merging them counts as a change. A failed `push()` doesn't detach the engine. It calls `syncEngineDidFailToPush(syncEngine, error)` on the engine's `delegate` instead. Without a delegate, the failure is ignored.

  `detach()` stops pushing and calls `close()` once. It can run before `open()` has finished or after it failed, so `close()` must handle both. `close()` isn't called again when `open()` finishes after `detach()`.

  A push-based engine passes incoming records to `receive(entries)`. `entries` must hold a record for every schema field.

  Install this package only to write your own sync engine; the engines depend on it already.

### Patch Changes

- b04e31b: Waits for the transport to open before sending store changes. Changes made while opening aren't queued. The protected `attach()` method now returns a promise and handles initial loading directly.
- Updated dependencies [b04e31b]
- Updated dependencies [b04e31b]
  - @nn/observable@2.0.0
  - @nn/store@2.0.0
