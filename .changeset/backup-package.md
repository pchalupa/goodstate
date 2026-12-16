---
"@goodstate/backup": minor
---

Adds `@goodstate/backup`, whose `backup` object exports a store to a self-describing JSON file and merges such a file back.

```ts
import { backup } from "@goodstate/backup";

const text = backup.export(store);
backup.import(store, text);
```

`backup.export(store, options?)` returns the backup as a JSON string. The file names its format with a `$schema` URL, records who produced it and when, and embeds the store's `schema.toJSONSchema()`, so another program can read it without the store's code. `options.creator` is the app's `{ name, version }`, and `options.produced` defaults to now.

`backup.import(store, text)` merges the backup into the store, or throws and merges nothing. It throws one of two errors:

- `BackupMalformedError`, from `@goodstate/backup/errors/backup-malformed-error`, when the text isn't JSON, has a `$schema` import doesn't know, doesn't have the shape of a backup, holds an entry whose kind or key doesn't match the schema, or holds entries the store can't decode.
- `BackupSchemaMismatchError`, from `@goodstate/backup/errors/backup-schema-mismatch-error`, when the backup's schema differs from the store's. Titles, descriptions and the order of properties and enumeration literals don't count.
