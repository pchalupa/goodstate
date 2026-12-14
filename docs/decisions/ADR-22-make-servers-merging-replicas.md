---
author: Petr Chalupa
date: 2026-12-06
---

# ADR-22: Make servers merging replicas

Amended by [ADR-27](ADR-27-compose-sync-engines-from-connectors.md): `LinkSync` is replaced by a plain `SyncEngine` over an internal `LinkTransport`, which `Links.accept` builds for each link.

Amends [ADR-15](ADR-15-stream-remote-changes-over-server-sent-events.md).

## Context

The example server is a relay. [`POST /push`](https://github.com/pchalupa/goodstate/blob/f126e795c8f1365ceb5916333cdede3b917678aa/examples/server/src/routes/sync.ts) stores each root as it arrives (`Object.assign` in memory, `HSET` in Redis) and publishes it to every stream. It doesn't merge. Clients converge only because each one merges what it receives and pushes the result again, which ADR-15 accepted.

The [Replication topologies](../notes/research/replication-topologies.md) note measured what that costs. One edit makes n uploads and n² downloads of a whole encoded root. The stored copy can also go back to an older state when two pushes arrive out of order.

The Server-side replicas note found the same core in every merging server it looked at: y-websocket, Hocuspocus, Automerge Repo and Loro. Each keeps one live document per name, shared by many thin per-connection links, and fans out from the document's own update event.

[`SyncEngine`](../../packages/sync-engine/src/sync-engine.ts) links one `Store` to one outside party. It sends the full state on connect and pushes every change after that. [`Store.onChange`](../../packages/store/src/store.ts) encodes changed roots lazily and caches the result for every listener.

## Decision

We will run a server as a full replica: a `Store` that merges what it receives. A new `@goodstate/server` package holds `LinkSync`, a `SyncEngine` for one accepted connection.

- Each accepted connection gets its own `LinkSync` on the shared `Store`. It sends the full state when it connects and pushes every change after that.
- When the connection ends, its `LinkSync` is disposed. It never retries, because the far side redials.
- Changes pushed by a client merge straight into the `Store`. Its `onChange` then drives every link.

A peer is a `Store` with engines attached, not a class. A Node process dials upstream with the same client engine a browser uses, and attaches persistence and bus engines the same way.

The app creates its Stores and routes each request to the right one. The library has no registry of documents.

`Store.merge` and `Store.onChange` get no origin. We will add it together with echo filtering, which is optional and comes later.

## Alternatives considered

**One engine that holds many connections.** It would subscribe to the `Store` once and write to a set of streams. We rejected it because `Session` has one state per engine. That engine would need its own bookkeeping for each connection, which the engine-per-connection shape gets for free.

**A `Peer` class that owns the `Store` and its engines.** It would give one object with start, stop and ready. We rejected it because the browser already composes a `Store` with engines, and a server peer composed the same way needs nothing new to learn.

**A registry keyed by document name.** Hocuspocus does this: it loads a document on first use, shares concurrent loads and evicts the document when its last connection leaves. We rejected it for now because apps already own their routing. A registry can be added later without changing links.

**Add an origin to `Store` now.** It would make echo filtering easy later. We rejected it because a merging server already removes the n² term on its own: merges that change nothing don't notify. The origin would be a breaking `Store` change with no user yet.

## Consequences

One edit costs about n uploads and n downloads instead of n uploads and n² downloads. The server's copy can no longer go back to an older state. Each change is encoded once, however many links are open.

Every client still receives its own change back. That's harmless, because merging it changes nothing, and echo filtering can remove it later.

Each Store held in memory costs that memory for as long as the process keeps it. Apps that host many documents have to decide when to drop a `Store`, until a registry exists.

A write to a link whose stream has already ended must not throw into the `Store`. `LinkSync` reports it through `onError` and is disposed.
