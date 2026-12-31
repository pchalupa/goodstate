---
author: Petr Chalupa
date: 2026-12-15
---

# ADR-38: Describe the store root with `Schema`

Amended by [ADR-44](ADR-44-let-shapes-read-their-own-values.md): `Shape` takes the type of its value as a type parameter, `Infer` reads that type instead of keeping a closed list, and `createProjector` is gone.

## Context

Until now a store's schema was an `object({...})`, the same builder used for any object inside the state. [`Store`](../../packages/store/src/store.ts) required its root to be an `ObjectSchema`, and so did `createStore` in [`@goodstate/react`](../../packages/react/src/index.ts).

The root isn't an ordinary object, though. Each top-level key is a separate root: `Store.encode`, `Store.merge` and `Store.onChange` work per root, and connectors persist each one under its own name. The root object itself is never stored. Giving it a title or nesting it inside another schema means nothing to the store, but the types allowed both.

So developers had to wrap their state in an object they never asked for, and the rule that top-level keys are roots lived only in documentation. The root was also the natural place for document-level behavior, such as converting the schema to JSON Schema ([ADR-39](ADR-39-import-only-json-schema-that-export-writes.md)), but it had no class of its own to hold it.

## Decision

We will describe the root with a dedicated class, `new Schema(properties)`, and `Store` and `createStore` will accept only a `Schema`.

```ts
const schema = new Schema({ tickets: array(object({ title: string() })), language: enumeration("en", "cs") });
const store = new Store(schema);
```

- `Schema` lives in [`packages/schema/src/schema.ts`](../../packages/schema/src/schema.ts). It holds `properties`, and it has no `type`, `title`, `description`, `entitle()` or `describe()`.
- The abstract base of every value class gives up the name `Schema` and becomes `Shape` ([`shape.ts`](../../packages/schema/src/shape.ts)), with its subclasses renamed to match ([ADR-40](ADR-40-name-base-classes-after-their-family-noun.md)). `object()` and `array()` accept only `Shape` children, so a `Schema` can't be nested.
- `Infer` reads the state type from each shape's `type` and the data that type carries: `literals` for an enumeration, `items` for an array and `properties` for an object. The `properties` branch covers the root `Schema` too, so roots and shapes need no extra type-only member, and `Shape` takes no type parameter.
- The two kinds stay apart through their other members. An `ObjectShape` isn't accepted as a `Schema` because it has no `toJSONSchema()`, and a `Schema` isn't accepted as a `Shape` because it has no `type` or `entitle()`.
- `createReconciler` and `createProjector` build the root `GMap` from `schema.properties`. Nested objects keep the `ObjectShape` path from [ADR-37](ADR-37-hide-crdts-behind-schema-typed-values.md).
- The conversions to and from JSON Schema live on `Schema` as `toJSONSchema()` and the static `Schema.fromJSONSchema()`.

## Alternatives considered

**`Schema` extends `ObjectShape`.** The reconciler and projector would have needed no change. We rejected it because the root would be an ordinary object schema again, so the types would still allow nesting and titling it, which is the confusion we set out to remove.

**Keep `Schema` as the base class and name the root something else**, such as `StoreSchema`. There would be no rename, and the store could have accepted both forms for a while, so the change wouldn't have been breaking. We rejected it because `Schema` would keep meaning "any value", and the class people create most often wouldn't get the obvious name.

## Consequences

The types now carry the rule that top-level keys are roots. A root can't be nested, titled or passed where a shape is expected, and `new Store(object({...}))` is a type error.

This is a breaking change to `@goodstate/schema`, `@goodstate/store` and `@goodstate/react`. Consumers replace the root `object()` with `new Schema()` and rename any `Schema` type import to `Shape`, and [ADR-40](ADR-40-name-base-classes-after-their-family-noun.md) renames the value classes in the same release. Inside this repository that meant rewriting every store root in tests, examples, READMEs and the thesis. ADR-13, ADR-30 and other records keep the old `object()` root, because they describe decisions as they stood.

A `Schema` has no annotations, so a root can't carry a title or description, either in code or in an exported document. If we need document-level metadata later, it will be a new option on `Schema`.

`Infer` is a closed list, so a new shape needs a branch there, next to the ones it already needs in the reconciler, the projector and the JSON Schema conversions. Because `Schema` and the shapes are told apart only by their members, a future method that makes an `ObjectShape` look like a `Schema` would let one pass as the other. The type tests in `schema.test.ts` and `store.test.ts` catch that.

Anything that reads `store.schema` structurally, such as [`sync-engine`](../../packages/sync-engine/src/replica.ts), keeps working, because it only reads `schema.properties`.
