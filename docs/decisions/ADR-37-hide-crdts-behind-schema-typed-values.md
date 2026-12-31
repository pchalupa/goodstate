---
author: Petr Chalupa
date: 2026-12-14
---

# ADR-37: Hide CRDTs behind schema-typed values

Amended by [ADR-44](ADR-44-let-shapes-read-their-own-values.md): `Store.query` and `Store.mutate` no longer cast, because each shape reads its own value and `createProjector` is gone. A stored scalar that doesn't fit its shape reads as the default, and an enumeration literal the schema doesn't declare reads as an `UndeclaredLiteral`.

## Context

Goodstate keeps state as CRDTs from [`@goodstate/entities`](../../packages/entities/src/entity.ts). [`GMap`](../../packages/entities/src/kinds/g-map.ts) merges each field on its own, [`RGA`](../../packages/entities/src/kinds/rga.ts) merges an ordered list of rows, and [`LWWRegister`](../../packages/entities/src/kinds/lww-register.ts) keeps the value with the newest timestamp. Each type has its own methods and its own merge rule. To merge well they need to know which field changed: if Alice moves a ticket and Bob raises its priority, the store has to see that Alice wrote the status and left the priority alone.

The code that reads and writes this state is application code: React components, selectors and event handlers. It's written by developers who know TypeScript objects and arrays and usually don't know CRDTs. One of Goodstate's design objectives is that these developers can edit ordinary objects and arrays without choosing CRDTs or writing merge rules.

Before [#89](https://github.com/pchalupa/goodstate/pull/89) (2026-11-02), the store exposed the CRDTs directly. `Store.fromSchema` read the top-level schema and built a `Collection` for each array and an `LWWRegister` for each string, and the state type mapped the schema to those classes. Apps read and changed state by calling methods on those instances.

The schema exists at runtime as data under [ADR-01](ADR-01-adopt-json-schema-as-the-schema-format.md). It describes every object, array and value in the state, including the item shape of an array that is still empty.

## Decision

We will hide CRDTs from application code. The schema decides how state is represented, and the app works only with plain TypeScript values of the type the schema infers.

The mapping is fixed per schema type. An object becomes a `GMap`, an array an `RGA`, and a string, number, boolean or enumeration an `LWWRegister`. [`createReconciler`](../../packages/store/src/reconciliation/create-reconciler.ts) builds the write side from the schema and [`createProjector`](https://github.com/pchalupa/goodstate/blob/bc77dd52346e6c08981ed57edf10e13cbb449107/packages/store/src/projections/create-projector.ts) builds the read side. Neither imports the other. Any other schema type throws `SchemaUnsupportedError` when the store is created. The developer never names a CRDT.

Reads go through `Store.query(selector)`. The selector receives a frozen snapshot of plain objects and arrays, with registers unwrapped to their values and only the fields the schema declares ([ADR-35](ADR-35-merge-maps-as-grow-only-maps.md)). Unchanged parts keep their references between reads, so a view can compare them with `===`.

Writes go through `Store.mutate(recipe)`. The recipe receives a draft: a mutable [`Draft`](../../packages/store/src/projections/draft.ts) with the same shape as the snapshot, built from proxies only for the parts the recipe touches. The developer changes it with assignments and array methods. When the recipe returns, the reconcilers compare the draft with the entity tree and write only what changed:

- A register is written only when its value differs by `Object.is`, so a field the recipe left alone keeps its timestamp and loses no concurrent edit.
- Array rows are matched to their `RGA` rows by object identity. A draft row, or a row taken from a `query` result, maps back to its entity. Any other object is a new row. The reconciler then assigns the new row order to `RGA.current` ([ADR-36](ADR-36-order-and-move-list-rows-with-rga-positions.md)).
- All changes from one recipe commit as one change, and `onChange` listeners hear about it once.

`Store` has no entity types in its public API. Entities appear only below it, as the encoded entries that `encode`, `merge` and sync engines pass around.

## Alternatives considered

**Expose the CRDTs to application code.** This is what the store did before #89, and it's how [Yjs](https://docs.yjs.dev/api/shared-types) and [Automerge](https://automerge.org/docs/reference/documents/) hand out their shared types. It lost on developer experience and learning curve. A developer has to learn each type's methods and merge rule before changing a single field. App code also depends on the entity classes, so every change to them reaches the app.

**Let the schema name a CRDT for each field.** Each field would declare its CRDT, such as a register, a counter or a list, next to its type. This could work, and it would let a field merge some other way than the default for its type. We rejected it for now because it adds complexity to every schema, while each JSON type has one sensible default today. A developer would also have to understand the CRDTs again to choose between them. A merge-strategy setting on a schema node remains possible later, as its own decision.

## Consequences

Application code is ordinary TypeScript. The same `query` and `mutate` calls work whatever storage or sync engines are attached, and they run without React or a network. Entity internals can change without touching apps. Replacing `LWWMap` with `GMap` ([#214](https://github.com/pchalupa/goodstate/pull/214)) and the `RGA` rework that removed `push` and `remove` ([#203](https://github.com/pchalupa/goodstate/pull/203)) changed no example app source. As of 2026-12-14, no example imports `@goodstate/entities`.

We accept one merge rule per JSON type, chosen by Goodstate. Two replicas that edit the same string concurrently keep one whole string, not a merge of the two texts. Two concurrent `count += 1` writes give one increment, not two. Apps that need text merging or counters can't get them until the merge-strategy setting is decided.

The store sees only the draft's final value, not the operations that produced it, so it infers intent:

- Replacing a row with a spread copy such as `{ ...ticket, done: true }` creates a new row and tombstones the old one. A concurrent edit to the old row is lost, along with any fields the local schema doesn't declare (ADR-35). Changing the row's fields in place keeps its identity.
- Arrays of primitives match items by index. `unshift` on `["x", "y"]` rewrites every register and adds one at the end, so concurrent edits to those items compete position by position.
- These rules live in the README and tests, not in the types. A developer learns them from documentation or from a surprising merge.

Every write pays for proxies and a walk of the paths the recipe touched. Every store needs its schema at runtime, and only the schema types above are supported.

`Store.query` and `Store.mutate` still cast the projected value to the inferred state type. That breaks the repository's no-casts rule and is open follow-up work.

Connectors and sync engines are unaffected, because they work with encoded entries below the store. [`@goodstate/react`](../../packages/react) wraps `query` and `mutate` and inherits the same rules.
