---
author: Petr Chalupa
date: 2026-12-10
---

# ADR-35: Merge maps as grow-only maps

Amended by [ADR-44](ADR-44-let-shapes-read-their-own-values.md): `createProjector` and the projector tree are gone. Each shape reads its own value, through one `Projector` for `Store.query` and a `Draft` for `Store.mutate`. Undeclared fields still never appear in either.

## Context

Apps of different versions run different schemas against the same store and connectors. A newer version declares a field that an older one doesn't know.

`LWWMap` in `@goodstate/entities` loses that field in two places. `Store.merge` passes remote entries through `MapReconciler.conform` (then named `MapStrategy`), which removes every field the local schema doesn't declare. `LWWMap.merge` also loops over local fields only, so remote-only fields are ignored. That makes the merge depend on its direction: `a.merge(b)` keeps the keys of `a`, and `b.merge(a)` keeps the keys of `b`. It isn't associative either. With `a = {x@1}`, `b = {}` and `c = {x@2}`, `(a⊔b)⊔c` ends with `x@2` and `a⊔(b⊔c)` with `x@1`.

The older replica then encodes its state without the newer fields. Connectors that overwrite per root, such as `RedisConnector` with one `HSET` per root, erase the newer version's data. The name is also wrong: nothing in `LWWMap` is last-writer-wins, because every field merges itself.

## Decision

We will replace `LWWMap` with `GMap`, a grow-only map, in `packages/entities/src/kinds/g-map.ts`. Its kind string is `"GMap"`. Its merge takes the union of the field names. A field only one side has is adopted, and a field both sides have is merged with its own merge. If the two fields have different kinds, we leave both untouched and don't throw, so a kind mismatch can't crash a sync. This is the `lmap` lattice of Conway et al. (2012, §3). It converges because set union and each field's merge are commutative, associative and idempotent (Shapiro et al. 2011, §2.3.1 and Spec. 11).

The store, not the entity, decides what the app sees. `MapReconciler.conform` keeps fields the schema doesn't declare. Next to the reconciler tree (the write side), the store builds a projector tree (the read side) from the schema with `createProjector`: a `MapProjector` for an object schema, a `ListProjector` for an array schema and a `RegisterProjector` for everything else. A map node lists the fields its schema declares and asks the entity for each one, so undeclared fields never appear in `Store.query` values or `Store.mutate` drafts, and nothing has to filter them. Both trees are built from one schema and neither imports the other.

Encoded maps carry `metadata.kind: "GMap"`. A payload with the old `"LWWMap"` kind fails to decode with `EntityKindUnknownError`. `SyncEngine` reports that through `onError` and merges nothing. We don't alias the old kind and we don't migrate persisted data. App versions from before and after this release can't sync with each other.

## Alternatives considered

**A. The map keeps every field and the store shows only declared fields.** This is the decision above. `GMap` is exactly the grow-only map from the papers, and entities stay free of schema knowledge. The cost is that projections stop being schema-free.

**B. The map knows which fields are visible.** `conform` would give `GMap` the declared names, and `current` would show only those while `merge` and `encode` cover all fields. Projections would stay unchanged. It lost because it puts a schema concept into the entity, every `derive` and `conform` has to carry the visible set, and `current` would no longer mean the state.

**C. Keep unknown fields outside the entity tree as raw encoded data.** It lost because two replicas that edit the same unknown field have no merge, so data is lost again.

We also considered keeping `LWWMap.merge` and only making `conform` keep undeclared fields. That doesn't help: the merge itself still ignores remote-only fields and isn't associative.

### How projections hide undeclared fields

**Pass the schema through projections at runtime.** `View` and `Draft` took an optional schema and filtered each field through `childSchema(schema, key)`. It lost because the schema had to travel through every projection call, `undefined` meant both "show everything" and "hidden", and the per-entity caches were correct only by convention.

**Wrap undeclared fields in a marker entity.** `conform` would wrap each undeclared field in an entity that merges and encodes as the field, and projections would skip it. It lost because entities are only for CRDTs.

**Mark undeclared fields in a store-owned `WeakSet`.** `conform` would add undeclared field instances to the set, and projections would skip them. It lost because the set has to be passed from `conform` to `View`, `Draft` and every tracker.

**Use the reconciler tree as the projectors' shape.** Reconcilers would tell projectors their child for each key. It lost because the shape still has to be passed through every call, the cache problems remain, and the read side would depend on the write side.

## Consequences

An older app version keeps, merges and re-encodes fields it doesn't declare, so it no longer erases a newer version's nested fields. The app never sees them.

Fields can't be removed. A field dropped from a schema stays in the data, hidden. Almeida, Shoker and Baquero (2018, section "A Map Embedding Causal δ-CRDTs", Fig. 17) call grow-only maps simple and used in early state-based designs, but say a map that allows removal of entries and supports recursive composition is not trivial. Giving each key its own causal context breaks when a key is re-created, because old versions of the mappings in other replicas could be considered more recent than newer mappings. Their map shares one causal context across the whole map, as Riak's map does. If we need removal, it gets its own decision.

We accept these limits and leave them for later:

- Changing a field's type between schema versions. Two replicas that hold different kinds under one name stay unmerged.
- Renaming fields between versions.
- Undeclared root-level properties. `Store.merge`, `SyncEngine.merge` and every connector's `open` still filter roots by schema. The shipped connectors persist one entry per root, so an older version never overwrites a newer version's root.
- Hidden fields on list rows replaced by a copy. `ListReconciler` matches object rows by identity, so `{ ...ticket, done: true }` becomes a new row with only declared fields, and the old row with its undeclared fields is tombstoned. A test documents this.

The release is a hard cut-over, and it is a major release for `@goodstate/entities` and `@goodstate/store`. Until every client is upgraded, each side fails to decode the other's maps. `Store.merge` decodes a whole batch before it commits, so a batch with one map root is dropped entirely. Persisted `LWWMap` data is lost, and the next full push overwrites it. Apps import `GMap` from `@goodstate/entities/kinds/g-map`. Existing ADRs that mention `LWWMap` stay as historical records.

## Sources

- Conway, Marczak, Alvaro, Hellerstein and Maier, [Logic and Lattices for Distributed Programming](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2012/EECS-2012-167.pdf), SoCC 2012, §3 (`lmap`).
- Shapiro, Preguiça, Baquero and Zawirski, [A comprehensive study of Convergent and Commutative Replicated Data Types](https://hal.inria.fr/inria-00555588), Inria RR-7506, 2011, §2.3.1 and Spec. 11 (G-Set).
- Almeida, Shoker and Baquero, [Delta State Replicated Data Types](https://arxiv.org/abs/1603.01529), JPDC 2018.
