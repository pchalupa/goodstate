---
author: Petr Chalupa
date: 2026-12-14
---

# ADR-36: Order and move list rows with RGA positions

Supersedes [ADR-03](ADR-03-use-rga-for-collection-row-order.md): this record describes the `RGA` that replaced its design. Partly supersedes [ADR-19](ADR-19-tombstone-removed-rows.md): its deferral of ordering no longer holds, and its permanent tombstones stay. Ends the ordering deferral of ADR-11.

## Context

ADR-03 chose RGA for row order. ADR-11 then reduced [`RGA`](../../packages/entities/src/kinds/rga.ts) to a keyed list whose `merge` is a set union, and ADR-19 brought back permanent tombstones as phase 1 while ordering stayed deferred. Until 2026-12-05, two replicas that each added a row and then merged showed different arrays. A reorder inside a `Store.mutate` draft was ignored, and an inserted row went to the end.

[#203](https://github.com/pchalupa/goodstate/pull/203) made order converge on 2026-12-05 without a record of its own. Several forces had changed since ADR-03:

- The store now writes positional changes. [`ListReconciler`](../../packages/store/src/reconciliation/list-reconciler.ts) builds the target row array and assigns it to `RGA.current`, so a drag on the example board or an insert at an index reaches the entity. ADR-03 rejected its alternatives partly because the write path only appended.
- Every `Time` carries a replica identity and the order between stamps is total, under [ADR-09](ADR-09-stamp-times-with-a-replica-identity.md). [`Time.receive`](../../packages/time/src/global-time.ts) moves the shared process clock forward when an entry is decoded, under [ADR-21](ADR-21-keep-one-clock-per-process.md). ADR-03 needed a key tiebreak and a clock private to each list because neither existed.
- ADR-19 made deletion permanent, so a removed key can't come back.
- Sync engines send whole encoded roots, so every merge carries every position a peer holds.
- [The array-like CRDT research note](../notes/research/array-like-crdts.md) points out that a move built from delete plus insert can leave two copies under concurrent moves. A real move keeps the element's identity and resolves competing positions.

## Decision

We will order rows with RGA's insertion tree and make a move a new position for the same row.

Every time a row is put in the list, the list records a position: the row's key, a fresh `Time` stamp, and the stamp of the position it comes after, or none for the head. The stamp is the position's id. Positions only accumulate, and we never change or drop one.

To read the list, we hang each position under the one it names and walk the tree depth first from the head, visiting siblings newest first. This is the [RGA](https://arxiv.org/html/1707.01747v3#S6) rule: concurrent insertions after the same anchor land in descending stamp order, so every replica that holds the same positions computes the same sequence. A row shows up once, at its newest position. Its older positions stay in the tree as hidden anchors, so rows placed after them keep their place.

A move records a new position for an existing key, and the newest position wins. Concurrent moves of one row leave one copy, at the position with the greater stamp. This is last-writer-wins on each row's position, as in [Kleppmann's list move](https://martin.kleppmann.com/2020/04/27/papoc-list-move.html), and the row keeps its key and its entity across the move.

`RGA` has no `push` or `remove`. Callers assign `current` the whole array they want. The setter keeps the longest run of rows that are already in relative order (the longest increasing subsequence of their old indexes) and records new positions only for the others, each after the row now in front of it. Moving one row in a list of 1,000 records one position. Rows missing from the new array are tombstoned under ADR-19.

`merge` unions the remote's tombstones and positions into ours and adopts remote rows we don't have. All three are grow-only sets, so the merge is commutative, associative and idempotent. `encode` writes `metadata.positions` as `{ [stamp]: { key, after? } }` next to the sorted `metadata.tombstones`, so order is persisted with the rows. `decode` passes every stamp to `Time.receive`, so the next local stamp is newer than anything loaded, and throws `RGAItemsUnplacedError` when a live row has no position.

## Alternatives considered

**Fugue or FugueMax.** ADR-03 named positional insert as the first reason to revisit [Fugue](https://arxiv.org/html/2305.00583v3), which avoids the backward interleaving RGA allows. We kept RGA because our elements are rows, not characters. Interleaving needs two replicas to insert runs of rows backward into the same gap at the same time, and the damage is an unexpected row order rather than garbled text. Fugue needs a left and a right origin per position and doesn't define moves either, so we would still build the move layer on top of a larger tree.

**Move as remove plus insert under a new key.** This needs no new mechanism. We rejected it because concurrent moves of one row leave two copies, and the row loses the key that `get`, store path resolution and UI list keys rely on. ADR-19's permanent tombstones also rule out reinserting under the old key.

**Fractional indexes, Logoot or LSEQ.** Each row would carry a sortable position string, and a move would overwrite it. We rejected it for the reason ADR-03 gave: identifier length grows with the edit pattern, and repeated inserts into one gap make it grow fastest. Concurrent inserts into the same gap can also interleave.

**Loro `MovableList`.** It already solves concurrent moves. We rejected it for the reason ADR-03 gave for every external library: it brings its own document model, identity scheme and storage format next to our entity layer.

**Record a new position for every row on each assignment.** The setter would be simpler. We rejected it because each assignment would grow the metadata by the length of the list, and it would override concurrent moves of rows this replica never touched.

## Consequences

Row order now converges and survives a reload. Merging replicas in any order, or merging the same one twice, gives the same array, and reordering or inserting rows in a draft changes the stored order.

We accept that metadata only grows. Every insert and every move leaves a position behind, and every encoded root carries all of them. As of 2026-12-05, the encoded snapshot in the store memory test grew from 395,969 to 590,905 bytes, about 49%. Dropping positions needs the same argument ADR-03 deferred: which anchors live rows and delayed merges still depend on. We haven't made it.

We accept a read cost after merges. Rebuilding the order sorts every position the list has ever recorded. [#227](https://github.com/pchalupa/goodstate/pull/227) skips that rebuild after a local assignment as of 2026-12-14, but a merge still rebuilds, and the cost grows with the number of moves.

Some concurrent edits land where a user may not expect them. A row inserted after a row that another replica moved at the same time stays where the moved row used to be, because it anchors to the old position. Concurrent moves resolve by stamp, so a device whose clock runs ahead wins them, which ADR-21 already accepts as clock drift. Concurrent backward runs can interleave, as described under Fugue.

This was a breaking change. `@goodstate/entities` shipped a major release: `push`, `remove`, `keys()` and the `tombstones` getter are gone, and data encoded before #203 fails to decode with `EncodedEntityMalformedError` without a migration, so every replica has to run the new version. `@goodstate/store` shipped a minor release because drafts now change order.
