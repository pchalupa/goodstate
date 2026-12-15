---
author: Petr Chalupa
date: 2026-12-15
---

# ADR-39: Import only JSON Schema that export writes

Amends [ADR-01](ADR-01-adopt-json-schema-as-the-schema-format.md).

## Context

[ADR-01](ADR-01-adopt-json-schema-as-the-schema-format.md) chose [JSON Schema 2020-12](https://json-schema.org/draft/2020-12/schema) so a schema can leave the process: be stored next to its data, compared with the version that wrote that data, or sent to a server. Writing a document out covers only half of that. A server or a later version of the app also has to read a stored document back into a schema the store can use.

JSON Schema is much larger than what a goodstate schema can express. It has optional properties, `anyOf`, string and number constraints, conditionals, and references to other documents. A goodstate schema has five types plus enumerations, every property is required, and there are no constraints ([ADR-01](ADR-01-adopt-json-schema-as-the-schema-format.md)).

[Zod](https://zod.dev/json-schema) has the same pair of functions. Its `z.fromJSONSchema()` is marked experimental as of 2026-12-15, and its documentation doesn't say how keywords it can't represent are handled.

## Decision

We will have `Schema.fromJSONSchema(document)` accept exactly the documents `schema.toJSONSchema()` can produce, and reject everything else.

- Key order and the order of `required` don't matter. Anything else that export never writes is rejected: an unknown keyword, a `title` on an inline node, a root `title` or `$id`, another `$schema` dialect, a `required` list that doesn't match the properties, a `$ref` outside `#/$defs/`, a definition whose `title` isn't its key, an unused definition, and a definition that refers back to itself.
- A rejected document throws `JSONSchemaUnsupportedError` ([`json-schema-unsupported-error.ts`](../../packages/schema/src/json-schema-unsupported-error.ts)). Its `pointer` is the [JSON Pointer](https://datatracker.ietf.org/doc/rfc6901/) of the part it couldn't read, for example `/properties/tickets/items`.
- Every `$ref` to the same definition resolves to one node instance, so exporting the result writes that definition again.
- On export, titled nodes move into `$defs` under their title. The `$ref` escapes the title as a JSON Pointer segment and then percent-encodes it, because a `$ref` is a URI fragment.

This gives a simple guarantee: exporting, importing and exporting again produces the same document.

## Alternatives considered

**Ignore keywords we can't represent.** Import would succeed on many more documents, including ones written by other tools. We rejected it because the result looks like it matches the document but doesn't. A schema with a `minLength` silently dropped, or an optional property made required, would be stored and synced as if it were correct.

**Accept a wider subset of JSON Schema**, such as optional properties or `anyOf`. This would make import useful for schemas written elsewhere, but every addition needs a matching feature in the builder, the store and its CRDT mapping ([ADR-37](ADR-37-hide-crdts-behind-schema-typed-values.md)). Until those features exist, accepting the keywords would mean ignoring them.

## Consequences

A document read back is exactly the schema that was written, and comparing two stored documents compares two real schemas.

Import is useless for JSON Schema written by other tools, such as an API specification or AI tool schemas. A hand-edited document that adds anything export wouldn't write is rejected with a pointer to the problem.

Every new builder feature must update export and import together, or the round trip breaks. The round-trip test in [`schema.test.ts`](../../packages/schema/src/schema.test.ts) is the guard for that.

Imported schemas have no static type, so `InferStateType` of one is `{ [key: string]: unknown }`. Code that needs typed state still has to declare the schema in TypeScript.
