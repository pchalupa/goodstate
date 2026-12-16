---
"@goodstate/backup": minor
---

Adds `@goodstate/backup`, whose `Backup` class exports a store to a self-describing JSON file and merges such a file back.

```ts
import { Backup } from "@goodstate/backup";

const backup = new Backup(store);
const text = backup.export();
backup.import(text);
```

`backup.export()` returns the backup as a JSON string. The file names its format with a `$schema` URL, records which package produced it and when, and embeds the store's `schema.toJSONSchema()`, so another program can read it without the store's code.

`backup.import(text)` merges the backup into the store, or throws and merges nothing. It throws one of two errors:

- `BackupMalformedError`, from `@goodstate/backup/errors/backup-malformed-error`, when the text isn't JSON, has a `$schema` import doesn't know, doesn't have the shape of a backup, or holds entries the store can't decode.
- `BackupSchemaMismatchError`, from `@goodstate/backup/errors/backup-schema-mismatch-error`, when the backup's schema differs from the store's. Titles, descriptions and the order of properties and enumeration literals don't count.
