# @goodstate/backup

Export a store to JSON. Importing merges the backup with current state, so later edits and new items survive.

## Installation

```sh
npm install @goodstate/backup @goodstate/store
```

## Usage

With a [store in `store.ts`](https://github.com/pchalupa/goodstate/tree/main/packages/store#usage), export a JSON string and merge it back.

```ts
import { Backup } from "@goodstate/backup";

import { store } from "./store";

const json = Backup.export(store);
Backup.import(store, json);
```

Your app handles file downloads and selection. The package never touches the DOM.

## Importing

The store can add fields or enumeration literals at any level. New fields start at their defaults. Import ignores titles, descriptions, ordering and JSON whitespace.

| Error                       | Cause                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------- |
| `BackupSchemaMismatchError` | A required property or enumeration literal disappeared, a field was renamed or its type changed.    |
| `BackupMalformedError`      | Invalid JSON, unsupported format or malformed encoded data. Check `cause` for the underlying error. |

If import throws, the store stays unchanged. A well-formed entry with the wrong entity kind or root key is skipped.

```ts
import { BackupMalformedError } from "@goodstate/backup/errors/backup-malformed-error";
import { BackupSchemaMismatchError } from "@goodstate/backup/errors/backup-schema-mismatch-error";

try {
	Backup.import(store, json);
} catch (error) {
	if (error instanceof BackupSchemaMismatchError) console.error("Incompatible schema");
	else if (error instanceof BackupMalformedError) console.error("Unreadable backup", error.cause);
	else throw error;
}
```

## Format

| Field      | Contents                                                                                                                                                          |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `$schema`  | [Format version](https://goodstate.dev/schemas/backup/v1.json), also shipped as `@goodstate/backup/schemas/v1.json`. Import compares the URL without fetching it. |
| `producer` | Package name and version                                                                                                                                          |
| `produced` | ISO 8601 UTC timestamp, ignored on import                                                                                                                         |
| `schema`   | `store.schema.toJSONSchema()`                                                                                                                                     |
| `content`  | `store.encode().data`, including merge metadata                                                                                                                   |
