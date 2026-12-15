---
author: Petr Chalupa
date: 2026-12-15
---

# ADR-40: Name base classes after their family noun

## Context

goodstate has several families of classes that share a base class or an interface: CRDT entities, trackers, projectors, reconcilers, connectors, errors and schema value classes. Their names are public. Apps import connectors and schema classes, catch errors with `instanceof`, and read these names in hover types and declaration files. Renaming one later is a breaking change.

Most families already share one naming shape, although we never wrote it down:

- [`Tracker`](../../packages/store/src/projections/tracker/tracker.ts) has `ListTracker` and `MapTracker`. [`Projector`](../../packages/store/src/projections/projector.ts) and [`Reconciler`](../../packages/store/src/reconciliation/reconciler.ts) each have a `List`, `Map` and `Register` variant.
- [`Connector`](../../packages/sync-engine/src/connector.ts) has `SseConnector`, `RedisConnector`, `IndexDbConnector`, `LocalStorageConnector`, `BroadcastConnector` and `DurableObjectConnector`. Its test double is `MemoryConnector`.
- Each package has one error base, such as `EntityError`, `StoreError`, `TimeError` or `RedisConnectorError`. The specific errors end in `Error` and put the subject and problem in front: [`RedisReplyError`](../../packages/redis-connector/src/errors/redis-reply-error.ts) extends `RedisConnectorError`, and `SchemaUnsupportedError` extends `StoreError`.

A few classes don't fit. The subclasses of [`Entity`](../../packages/entities/src/entity.ts) are `LWWRegister`, `GMap` and `RGA`, the names these structures have in the CRDT literature. [`Delegatable`](../../packages/observable/src/delegatable.ts), [`Encodable` and `Decodable`](../../packages/entities/src/codable.ts) describe something a class can do, and unrelated classes such as `Entity`, `Session` and `Outbox` implement them.

[ADR-38](ADR-38-describe-the-store-root-with-schema.md) gave the store root the name `Schema`, which until then belonged to the base of the schema value classes. Its first draft renamed the base to `SchemaNode` and kept `StringSchema`, `ObjectSchema` and the other subclasses. The base then no longer shared a noun with its subclasses, and the subclasses shared a noun with the root, which they aren't a kind of.

A bare base name exported from a package can clash with a global type, such as the DOM [`Node`](https://developer.mozilla.org/en-US/docs/Web/API/Node), or with a word the repository already uses for something else.

## Decision

We will name class families by these rules:

1. The base class or interface takes the bare family noun: `Entity`, `Tracker`, `Connector`, `Shape`. It gets no `Base`, `Abstract` or `I` marker.
2. Each subclass or implementation ends with the family noun and puts its qualifier in front: `ListTracker`, `SseConnector`, `StringShape`. Test doubles do the same with a qualifier such as `Memory`, `Fake` or `Test`.
3. When the bare noun is a global or too generic to export, such as `Error`, `Node` or `Type`, the base adds its package or subject in front, and subclasses keep only the last noun: `RedisConnectorError` and `RedisReplyError`.
4. A subclass that implements a structure with an established name keeps that name, even when it doesn't end with the family noun: `LWWRegister`, `GMap`, `RGA`.
5. Capability interfaces that unrelated classes implement are adjectives ending in `-able`, such as `Delegatable` and `Encodable`, and these rules don't apply to them.
6. Files and subpath exports follow the class name in kebab-case: `list-tracker.ts`, `string-shape.ts`, `@goodstate/schema/string-shape`.

For the schema value classes this means the base is `Shape` and the subclasses are `StringShape`, `NumberShape`, `BooleanShape`, `EnumerationShape`, `ObjectShape` and `ArrayShape`, in `shape.ts`, `string-shape.ts` and so on. The root keeps the name `Schema` from ADR-38. It isn't part of the family, because a `Schema` is made of shapes:

```ts
import { Schema, type Shape } from "@goodstate/schema";
import { ObjectShape } from "@goodstate/schema/object-shape";

export function createReconciler(schema: Schema): MapReconciler;
export function createReconciler(schema: ObjectShape<Record<string, Shape>>): MapReconciler;
```

We picked "shape" because the other nouns we looked at are taken. `Node` is a DOM global, and `JSONSchemaNode` already names a node of an exported JSON Schema document. "Type" already means a TypeScript type, as in `InferStateType`, and the runtime `type` field, and `ObjectType` reads like a TypeScript utility type. "Field" names `GMap` fields and doesn't fit array items, "kind" names entity kinds, and "definition" names `$defs` entries. The factories `string()`, `object()` and the rest keep their names, and so does `InferStateType`, which names what it produces, like `InferValueType` in `@goodstate/entities`.

## Alternatives considered

**A `Base` or `Abstract` marker on the base**, such as `BaseConnector` or `AbstractEntity`. The subclasses could then keep any name, and the marker would say the class can't be created directly. We rejected it because the `abstract` keyword or the interface already says that, and every signature that accepts any member of the family would carry the marker, as in `createReconciler(schema: BaseShape)`. The bare noun is what those signatures mean.

**The qualifier after the family noun**, such as `ConnectorSse` or `ShapeString`. This sorts a family together in file listings and autocomplete. We rejected it because it doesn't read as English, and directories and packages already group each family.

**An `I` prefix on interfaces**, such as `IConnector`. We rejected it because callers don't care whether a base is an interface or an abstract class, and the [TypeScript coding guidelines](https://github.com/microsoft/TypeScript/wiki/Coding-guidelines) don't use the prefix either.

**No repository-wide rule.** Each package would choose its own names. We rejected it because that's how the first draft of ADR-38 ended up with `SchemaNode` next to `StringSchema`, and fixing a public name afterwards is a breaking change.

## Consequences

A name alone now tells a reader which family a class belongs to and whether it's the base or a member. The bare noun reads naturally in signatures that accept any member, such as `Connector` or `Shape`.

Applying the rule to the schema classes is a breaking change to `@goodstate/schema`. Consumers rename the `Schema` type to `Shape` and change imports such as `ObjectSchema` from `@goodstate/schema/object-schema` to `ObjectShape` from `@goodstate/schema/object-shape`. It ships in the same major release as ADR-38, in the same [changeset](../../.changeset/describe-store-root-with-schema.md). Code that only calls the factories doesn't change. Earlier ADRs and the CHANGELOGs keep the old names, because they describe the code as it was.

A new family has to find a noun that's free. Sometimes the obvious one is taken and we accept a less obvious one, as with `Shape`. Once a noun names a family, it keeps that one meaning: store tests that held a `Schema` in a variable called `shape` now call it `schema`.

Rules 4 and 5 are judgment calls, so no lint rule can check them. Reviewers check the names of new classes against this record.
