---
author: Petr Chalupa
date: 2026-12-14
---

# ADR-36: Replicate by exchanging state

This record writes down a choice Goodstate has followed since its first entities. Every entity was built to merge whole states, and the sync layer from [ADR-13](ADR-13-attach-persistence-and-sync-from-outside-the-store.md) onward exchanges them.

## Context

Replicas edit independently, including while offline, and have to converge once they meet again. A CRDT can be specified in two ways ([CRDT types §1](../notes/research/crdt-types.md)). A state-based replica sends its state, and the receiver merges it with a join that is commutative, associative and idempotent. An op-based replica sends each operation, and every receiver applies it. That needs delivery exactly once and in causal order, so concurrent operations are the only ones that have to commute. Shapiro et al. (2011, §2.4) show that either kind can emulate the other, but they cost different things. State-based replication sends more data per message. Op-based replication needs a reliable channel and has to keep the operations themselves.

A replica in Goodstate is a `Store`, and its entities are trees of three kinds, all in [`packages/entities/src/kinds`](../../packages/entities/src/kinds). [`LWWRegister`](../../packages/entities/src/kinds/lww-register.ts) keeps a value and its [`Time`](../../packages/time/src/time.ts) stamp. [`GMap`](../../packages/entities/src/kinds/g-map.ts) merges fields by name ([ADR-35](ADR-35-merge-maps-as-grow-only-maps.md)). [`RGA`](../../packages/entities/src/kinds/rga.ts) keeps row positions and a set of removed keys ([ADR-19](ADR-19-tombstone-removed-rows.md)).

The backends are different kinds of channel. IndexedDB and `localStorage` hold a value per key and keep no history. A `storage` event or a `BroadcastChannel` message reaches only the tabs that are open at that moment. A server-sent events stream drops whatever it misses while it's disconnected. Under [ADR-27](ADR-27-compose-sync-engines-from-connectors.md), every backend is a connector behind the same `SyncEngine`.

## Decision

We will replicate by exchanging state. A replica sends encoded entities, which carry the metadata a merge needs, and the receiver merges them into its own tree with `Entity.merge`. No replica keeps a log of operations, and no backend has to deliver anything in order or only once.

The [`Replica`](../../packages/sync-engine/src/replica.ts) interface is the whole contract. `encode()` returns one encoded entry per root property, `onChange` reports the roots a change touched, and `merge(entries)` folds a batch of entries in. [`SyncEngine`](../../packages/sync-engine/src/sync-engine.ts) sends the full state when it connects and after a reconnect, and then one batch of changed roots per change. Every entity kind we add has to merge as a join, so that merging the same state twice, or in any order, gives the same result.

The unit we send is a whole root. Editing one ticket sends the encoded `boards` entry, and the receiving store still merges the ticket's fields one by one.

## Alternatives considered

**Op-based replication.** Each mutation would become an operation, such as setting a field or inserting a row, sent to every replica and applied there. We rejected it because the operations themselves are the record. The log grows with every operation, while a register's state holds only the latest value. A replica that comes back after a week, or a tab opened for the first time, would need every operation since the last point it shares with the sender, or a snapshot to start from. The channel would also have to deliver each operation once and in causal order, which none of our backends give us. Systems such as [Automerge](https://automerge.org/) and [Yjs](https://docs.yjs.dev/) build that machinery from a hash-linked change graph or per-client state vectors ([CRDT deltas §1–5](../notes/research/crdt-deltas.md)). The state-based merge was simpler: it's a function of two values, and the existing entities were already shaped that way.

**Delta-state replication now.** A delta is a small state in the same lattice as the full state, holding only what a mutation changed, and the receiver applies it with the same merge (Almeida, Shoker and Baquero 2018). It keeps the entity model and sends far less data than a whole root. We are not adopting it yet. Deltas alone converge over a lossy channel, but a replica that misses one only catches up at the next full exchange. Reliable catch-up needs a durable counter per replica, a delta buffer and a map of what each peer has acknowledged ([CRDT deltas §6](../notes/research/crdt-deltas.md)). We plan to add deltas later to reduce network load, as a refinement of this decision rather than a replacement for it.

## Consequences

A replica catches up in a single exchange, however many edits it missed. A register written `A`, then `B`, then `C` while offline arrives at the peer as `C` with its stamp, and `B` is never sent. Storage connectors keep the current value of each root, and a server keeps the current state. That is why [ADR-15](ADR-15-stream-remote-changes-over-server-sent-events.md) could resend the full snapshot on reconnect instead of replaying history.

Lost, reordered and duplicated messages are harmless. A failed push is dropped, because the next change or reconnect sends the state again. A client that receives its own change back from a merging server ([ADR-22](ADR-22-make-servers-merging-replicas.md)) merges it and nothing changes.

We accept the bandwidth cost. A message grows with the root, not with the edit, so changing one ticket's title sends the whole board. Every connect and reconnect sends the full state. For an app whose roots grow large, this is the first limit it will hit.

State still grows where a merge needs history. `RGA` keeps every removed key forever, and `GMap` can't drop a field. Exchanging state doesn't avoid that growth; it keeps it inside the entity, where it's sent with every message that carries the root.

Adding deltas is follow-on work in the engine and the entities, not in connectors. Each entity kind needs a `delta` that returns the changed part as an entity of the same kind, so the existing `merge` can apply it. The engine needs the counter, buffer and acknowledgement map, and they have to survive a restart. Because a connector only moves batches of entries (ADR-27), connectors don't change.

## Sources

- Shapiro, Preguiça, Baquero and Zawirski, [Conflict-free Replicated Data Types](https://doi.org/10.1007/978-3-642-24550-3_29), SSS 2011, §2.
- Shapiro, Preguiça, Baquero and Zawirski, [A comprehensive study of Convergent and Commutative Replicated Data Types](https://hal.inria.fr/inria-00555588), Inria RR-7506, 2011, §2.3–2.4.
- Almeida, Shoker and Baquero, [Delta State Replicated Data Types](https://arxiv.org/abs/1603.01529), JPDC 2018.
