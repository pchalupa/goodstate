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

- Key order and the order of `required` don't matter. Anything else that export never writes is rejected: an unknown keyword, a root `title` or `$id`, a missing or different `$schema`, a `required` list that doesn't match the properties, and any `$ref` or `$defs`.
- A rejected document throws `JSONSchemaUnsupportedError` ([`json-schema-unsupported-error.ts`](../../packages/schema/src/errors/json-schema-unsupported-error.ts)). Its message names what it couldn't read, for example `Unsupported keyword "minLength"`. It doesn't say where in the document that is. Documents come from export, so a rejection usually means a newer version wrote something this one can't read, and the keyword is enough to tell which.
- Export writes every node inline, with its `title` and `description` on the node itself. A title is only an annotation, so two different nodes may share one. Reusable definitions in `$defs` are left for a later version.

This gives a simple guarantee: exporting, importing and exporting again produces the same document.

## Alternatives considered

**Ignore keywords we can't represent.** Import would succeed on many more documents, including ones written by other tools. We rejected it because the result looks like it matches the document but doesn't. A schema with a `minLength` silently dropped, or an optional property made required, would be stored and synced as if it were correct.

**Accept a wider subset of JSON Schema**, such as optional properties or `anyOf`. This would make import useful for schemas written elsewhere, but every addition needs a matching feature in the builder, the store and its CRDT mapping ([ADR-37](ADR-37-hide-crdts-behind-schema-typed-values.md)). Until those features exist, accepting the keywords would mean ignoring them.

## Consequences

A document read back is exactly the schema that was written, and comparing two stored documents compares two real schemas.

Import is useless for JSON Schema written by other tools, such as an API specification or AI tool schemas. A hand-edited document that adds anything export wouldn't write is rejected, but the error doesn't say where. A `pointer` field can be added later without breaking callers.

Every new builder feature must update export and import together, or the round trip breaks. The round-trip test in [`schema.test.ts`](../../packages/schema/src/schema.test.ts) is the guard for that.

Imported schemas have no static type, so `Infer` of one is `{ [key: string]: unknown }`. Code that needs typed state still has to declare the schema in TypeScript.
