---
author: Petr Chalupa
date: 2026-12-06
---

# ADR-23: Put a transport under sync engines

Amended by [ADR-27](ADR-27-compose-sync-engines-from-connectors.md): `RemoteSync` is removed. `SyncEngine` itself is concrete and takes a transport, every backend is a `Transport`, `pull` is gone, and `open` receives the replica's root names.

Amends [ADR-15](ADR-15-stream-remote-changes-over-server-sent-events.md) and [ADR-16](ADR-16-give-sync-engines-a-connection-lifecycle.md).

## Context

ADR-15 rejected a `Remote` interface under the SSE engine because it would have had one implementation. [`SseSync`](../../packages/sse-sync/src/sse-sync.ts) owns its `EventSource` and `fetch` directly.

That has changed. Servers now accept links too ([ADR-22](ADR-22-make-servers-merging-replicas.md)). A Redis pub/sub bus and a future WebSocket transport would each need the same connect, merge and push logic again.

[`SyncEngine.push`](../../packages/sync-engine/src/sync-engine.ts) takes one root at a time, so a commit that changes three roots becomes three separate sends.

## Decision

We will add a `Transport` interface and a generic `RemoteSync` engine to `@goodstate/sync-engine`.

A transport only moves batches of encoded entries. It has no merge logic and knows nothing about the `Store`.

- `open(signal)` resolves once the first state has arrived.
- `send(entries)` sends a batch.
- `close()` ends the connection.
- Its delegate reports `transportDidReceive`, `transportDidReconnect`, `transportDidFail` and `transportDidClose`. `transportDidReconnect` means the transport reconnected by itself and delivered the far side's state again, so `RemoteSync` pushes its full state. `transportDidClose` means the transport gave up, so the session drops.

`RemoteSync` turns any client transport into a sync engine. It is the only remote engine for browsers and for Node peers that dial upstream.

Server transports build on `@goodstate/server`'s `LinkSync`. Each transport package ships both halves of its wire. `@goodstate/sse-sync` exports `SseTransport`, and `@goodstate/sse-sync/server` exports `SseServer`.

`SyncEngine.push` will take one batch of entries per commit instead of one root. This applies to every engine.

We will remove `SseSync`. Users write `new RemoteSync(store, new SseTransport(url))` instead.

## Alternatives considered

**A transport interface on the server side only.** Client engines would stay transport-specific, as `SseSync` is today. We rejected it because every client transport would carry its own copy of the connect, merge and reconnect logic, and a Node peer dialing over Redis would need another engine.

**Keep `SseSync` as a one-line shortcut over `RemoteSync`.** Existing code would keep working. We rejected it because it gives two ways to build the same engine, and the protocol change in [ADR-24](ADR-24-rework-the-sse-protocol.md) breaks existing servers anyway.

**Keep pushing one root at a time.** No engine would change. We rejected it because a commit would go out as several requests and could land partly when one request fails.

## Consequences

Adding a wire means writing a transport, not an engine. The merge, connect and error logic lives once in `RemoteSync` and `LinkSync`.

The `push` signature changes for [`IndexDbSync`](../../packages/indexdb-sync/src/index-db-sync.ts), [`BroadcastSync`](../../packages/broadcast-sync/src/broadcast-sync.ts), [`LocalStorageSync`](../../packages/local-storage-sync/src/local-storage-sync.ts) and any engine written outside this repository. All of them need a major release.

`SseSync` users have to migrate, and the release Changesets carry the migration. ADR-15's `EventSource`-based engine and its rejection of a `Remote` interface no longer apply.
