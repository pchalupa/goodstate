# @goodstate/backup

Saves a goodstate store to a JSON file and merges such a file back into a store.

## Installation

```sh
npm install @goodstate/backup @goodstate/store
```

## Usage

```ts
import { Backup } from "@goodstate/backup";
import { BackupMalformedError } from "@goodstate/backup/errors/backup-malformed-error";
import { BackupSchemaMismatchError } from "@goodstate/backup/errors/backup-schema-mismatch-error";

const json = Backup.export(store);

try {
	Backup.import(store, json);
} catch (error) {
	if (error instanceof BackupSchemaMismatchError) {
		// The backup's schema doesn't fit the store's schema.
	} else if (error instanceof BackupMalformedError) {
		// The text isn't a backup this version can read.
	} else {
		throw error;
	}
}
```

`Backup.export` returns a JSON string and `Backup.import` takes one. Downloading and picking the file is up to the app, so the package never touches the DOM.

## Format

The file is JSON indented with tabs.

```json
{
	"$schema": "https://goodstate.dev/schemas/backup/v1.json",
	"producer": { "name": "@goodstate/backup", "version": "11.1.1" },
	"produced": "2026-12-15T14:02:11.000Z",
	"schema": {
		"$schema": "https://json-schema.org/draft/2020-12/schema",
		"type": "object",
		"properties": { "users": { … }, "boards": { … }, "language": { … } }
	},
	"content": { "users": { … }, "boards": { … }, "language": { … } }
}
```

- `$schema` is the format version. It points to the format's JSON Schema, shipped as `@goodstate/backup/schemas/v1.json`. `Backup.import` only compares the string and never fetches it.
- `producer` is this package's name and version.
- `produced` is when the file was written, as an ISO 8601 UTC string. `Backup.import` ignores it.
- `schema` is the store's schema, as `store.schema.toJSONSchema()` writes it.
- `content` is `store.encode().data`, the same data sync sends between devices.

## Importing

`Backup.import` merges the backup like sync merges another device's state. The newer edit wins, so an older backup doesn't undo later edits or remove new items.

The store's schema may add properties and enumeration literals at any level. Properties missing from the backup get their defaults. Any other change, such as a renamed property or a changed type, throws `BackupSchemaMismatchError`. Titles, descriptions and ordering don't count.

Text that isn't JSON or a backup the store can read throws `BackupMalformedError`, with the underlying error as `cause` when there is one.

When import throws, the store stays unchanged. Files reformatted in a text editor import fine. Entries in hand-edited `content` that don't fit the store's schema are skipped.
