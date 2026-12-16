---
"@goodstate/backup": minor
"@goodstate/schema": minor
---

Adds `@goodstate/backup`, whose `backup` object exports a store to a self-describing JSON file and merges such a file back.

```ts
import { backup } from "@goodstate/backup";

const text = backup.export(store);
backup.import(store, text);
```

`backup.export(store, options?)` returns the backup as a JSON string. The file names its format with a `$schema` URL, records who produced it and when, and embeds the JSON Schema of the store it came from, so another program can read it without the store's code. `options.creator` is the app's `{ name, version }`, and `options.produced` defaults to now.

`backup.import(store, text)` merges the backup into the store, or throws and merges nothing. It throws one of two errors:

- `BackupMalformedError`, from `@goodstate/backup/errors/backup-malformed-error`, when the text isn't JSON, has a `$schema` import doesn't know, doesn't have the shape of a backup, holds an entry whose kind or key doesn't match the schema, or holds entries the store can't decode.
- `BackupSchemaMismatchError`, from `@goodstate/backup/errors/backup-schema-mismatch-error`, when the backup's schema differs from the store's. Titles, descriptions and the order of properties and enumeration literals don't count.

Adds `toJsonSchema()` to schemas in `@goodstate/schema`, which writes the schema as JSON Schema 2020-12. An enumeration becomes a `string` with an `enum`, an object lists every property as `required`, and `title` and `description` carry over. It writes no `$schema`; `@goodstate/backup` adds it when it embeds the schema.
