# @goodstate/backup

## 16.0.0

### Patch Changes

- fceb0c2: Shortens API summaries in editor hovers so examples and usage constraints are easier to find.
- 3e9441d: The README now starts with installation steps and a usage example you can try in your project.
- Updated dependencies [3eaa37a]
- Updated dependencies [3eaa37a]
- Updated dependencies [fceb0c2]
- Updated dependencies [3e9441d]
  - @goodstate/guards@16.0.0
  - @goodstate/schema@16.0.0

## 15.0.0

### Patch Changes

- @goodstate/guards@15.0.0
  - @goodstate/schema@15.0.0

## 14.0.0

### Major Changes

- 609b395: Private class members are now JavaScript `#private` fields, so internal state is no longer reachable through bracket access such as `store["root"]`, and it no longer shows up in `Object.keys` or spreads of class instances.

  If you wrap Goodstate instances in a Proxy-based reactivity library such as Vue's `reactive` or MobX's `observable`, their methods now throw a `TypeError`. Opt them out of proxying instead, for example with Vue's `markRaw(store)`.

### Patch Changes

- a58ae84: Rewrite the doc comments of every public export, so editor hovers explain what it does, which errors it throws and its defaults, and show an example that starts with its import.
- Updated dependencies [609b395]
- Updated dependencies [a58ae84]
  - @goodstate/schema@14.0.0
  - @goodstate/guards@14.0.0

## 13.2.0

### Patch Changes

- Updated dependencies [0ad428f]
  - @goodstate/schema@13.2.0
  - @goodstate/guards@13.2.0

## 13.1.0

### Patch Changes

- Updated dependencies [63db6d6]
  - @goodstate/guards@13.1.0
  - @goodstate/schema@13.1.0

## 13.0.0

### Minor Changes

- 13c1741: Add a static `is` guard to every error class, so `BackupMalformedError.is(error)` narrows a caught value without `instanceof`.

### Patch Changes

- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
  - @goodstate/guards@13.0.0
  - @goodstate/schema@13.0.0

## 12.0.0

### Minor Changes

- 6529f7e: Adds `@goodstate/backup`, whose `Backup` class exports a store to a self-describing JSON file and imports such a file back by merging it.

  ```ts
  import { Backup } from "@goodstate/backup";

  const json = Backup.export(store);
  Backup.import(store, json);
  ```

  `Backup.export(store)` returns the backup as a JSON string. The file names its format with a `$schema` URL, records which package produced it and when, and embeds the store's `schema.toJSONSchema()`, so another program can read it without the store's code.

  `Backup.import(store, json)` merges the backup into the store, so for each value the newer edit wins, or throws and merges nothing. It throws one of two errors:

  - `BackupMalformedError`, from `@goodstate/backup/errors/backup-malformed-error`, when the text isn't JSON, has a `$schema` it doesn't know, doesn't have the shape of a backup, has a schema `Schema.fromJSONSchema` can't read, or holds entries the store can't decode.
  - `BackupSchemaMismatchError`, from `@goodstate/backup/errors/backup-schema-mismatch-error`, when the store's schema can't hold the backup's. A backup written before the store added properties or enumeration literals merges, and the added properties keep their defaults. A property the store doesn't declare, a literal it doesn't allow or a changed type is refused. Titles, descriptions and the order of properties and enumeration literals don't count.

### Patch Changes

- Updated dependencies [b85b326]
- Updated dependencies [b85b326]
- Updated dependencies [b85b326]
- Updated dependencies [b85b326]
  - @goodstate/schema@12.0.0
  - @goodstate/guards@12.0.0
