---
author: Petr Chalupa
date: 2026-12-09
---

# ADR-27: Compose sync engines from connectors

Amends [ADR-20](ADR-20-ship-localstorage-persistence-as-one-sync-engine.md) and [ADR-22](ADR-22-make-servers-merging-replicas.md), and supersedes ADR-23's `RemoteSync` and `Transport`.

## Context

[ADR-13](ADR-13-attach-persistence-and-sync-from-outside-the-store.md) moved persistence and sync out of the store into sync engines. By early December 2026 there were two ways to connect a store to a backend.

Storage backends subclassed `SyncEngine`. `IndexDbSync`, `LocalStorageSync` and `BroadcastSync` overrode the `open`, `close`, `push` and `pull` hooks, called `receive` with incoming entries, and drove the protected `session`, `errors` and `replica` fields to report failures or drop the connection. To write one, an author had to know how the engine's session and error handling worked inside.

Remote wires went through ADR-23's `RemoteSync`, a generic engine over a `Transport` that only moved batches of encoded entries. `SseTransport` was the one implementation. The connect, merge and reconnect logic lived in `RemoteSync`, and every storage subclass also carried its own version of it.

Both paths did the same job from the engine's side. They handed over the starting state, sent changes and reported what arrived. Redis storage and pub/sub were the next backends to add, and each would have had to pick one of the two patterns.

## Decision

We will narrow the integration point to the smallest surface a backend needs, so adding a backend means writing a small class instead of extending a whole engine.

`SyncEngine` becomes one concrete class with no hooks to override. It takes a replica and a [`Connector`](../../packages/sync-engine/src/connector.ts), and exposes that connector, typed as the one passed in:

```ts
const persistence = new SyncEngine(store, new IndexDbConnector("my-app"));
const remote = new SyncEngine(store, new SseConnector(new URL("/sync", location.origin)));
```

A connector moves batches of encoded entries keyed by root name, and nothing else:

- `open(signal, roots)` connects, hands any saved or initial state to `connectorDidReceive`, and then resolves. `roots` names the replica's schema roots, so a storage connector knows what to read.
- `send(entries)` sends one batch and rejects when it doesn't get through.
- `close()` ends the connection.

A connector reports back through its delegate: `connectorDidReceive`, `connectorDidReconnect`, `connectorDidFail` and `connectorDidClose`. The `Connector` and `ConnectorDelegate` interfaces and the `Entries` type ship from the `@goodstate/sync-engine/connector` entry point.

[`SyncEngine`](../../packages/sync-engine/src/sync-engine.ts) owns everything else for every backend: the connection lifecycle in [`Session`](../../packages/sync-engine/src/session.ts), the [`Outbox`](../../packages/sync-engine/src/outbox.ts) that sends one batch at a time, merging received batches into the replica, reporting errors to `onError`, and pushing the full state on connect and again after `connectorDidReconnect`.

Every existing backend becomes a connector, and `RemoteSync`, `Transport` and the `pull` hook are removed.

## Alternatives considered

**Keep subclasses for storage and `RemoteSync` for wires**, the state after ADR-23. Nothing would break. We rejected it because a backend author would still choose between two patterns for the same job, and a storage author would still need the engine's internals.

**Keep `SyncEngine` abstract with a smaller set of hooks.** It would shrink what a subclass overrides without changing how backends are built. We rejected it because a subclass still inherits the engine's state, so the engine couldn't change its session or outbox without breaking every backend written outside this repository.

**Separate interfaces for storage and remote backends**, like ADR-13's `Repository` and `Remote`. Each could fit its own case more closely. We rejected it because the engine treats both the same way: it takes a starting state, sends batches and merges what arrives. Two interfaces would double the documentation and tests without changing behavior.

## Consequences

A new backend is one class with three methods and a delegate. Since this change, [`RedisConnector`](../../packages/redis-connector/src/redis-connector.ts) and [`DurableObjectConnector`](../../packages/durable-object-connector/src/durable-object-connector.ts) were added without touching `@goodstate/sync-engine`. The example server's Durable Object in [`examples/server/src/worker.ts`](../../examples/server/src/worker.ts) is a plain `SyncEngine` over `DurableObjectConnector`.

The connect, merge, outbox and reconnect logic lives once, and the engine's tests cover it for every backend. The engine can change that logic without breaking connectors outside this repository, as long as the `Connector` contract holds.

This is a breaking change. `@goodstate/sync-engine` and every backend package got a major release, and a custom `SyncEngine` subclass has to be rewritten as a connector. The [`@goodstate/sync-engine` changelog](../../packages/sync-engine/CHANGELOG.md) carries the migration.

Without `pull`, a storage connector reads every root inside `open` and hands them over in one batch. That is why `open` receives the root names.

A connector only sees whole batches. Anything smarter, such as diffing entries or sending only some roots, can't be added from a backend; it has to go into the engine for everyone. Behavior a subclass could override before is now fixed for every connector: the full state goes out on connect and after a reconnect, and one batch is in flight at a time.

The change also left the package names behind. They still ended in `-sync` while exporting connectors, which ADR-28 renamed to `-connector`. Building an engine took three installs, which ADR-29 addressed with factories and [ADR-30](ADR-30-construct-sync-engines-with-new.md) replaced with `new SyncEngine(store, connector)`.
