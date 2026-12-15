---
"@goodstate/schema": minor
---

Add `schema.toJSONSchema()` and `Schema.fromJSONSchema(document)`, which convert a `Schema` to and from a JSON Schema 2020-12 document, so you can store a schema next to your data or send it to a server.

Titled schemas move into `$defs`, and two different schemas with the same title throw a `SchemaTitleConflictError`. A shape that isn't one of the built-in shapes throws a `ShapeUnsupportedError`. `fromJSONSchema` reads exactly what `toJSONSchema` writes. Anything else, such as `minLength`, `anyOf` or an optional property, throws a `JSONSchemaUnsupportedError` whose `pointer` names the part it couldn't read.

Import the errors from `@goodstate/schema/errors/schema-title-conflict-error`, `@goodstate/schema/errors/shape-unsupported-error` and `@goodstate/schema/errors/json-schema-unsupported-error`. All extend `SchemaError` from `@goodstate/schema/errors/schema-error`.
