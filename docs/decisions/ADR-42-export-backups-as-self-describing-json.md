---
author: Petr Chalupa
date: 2026-12-15
---

# ADR-42: Export backups as self-describing JSON

## Context

Local-first apps keep the person's data on their device. A browser can clear its storage and a sync server can disappear, so a person needs a way to take their data out and bring it back, on the same device or another one. Any app built on a goodstate store needs this, not one example app.

No interchange standard covers arbitrary app state. What keeps such a file useful is that a person or a coding agent can read it and convert it into whatever the next tool needs. So the file has to explain its own fields.

A backup file outlives the release that wrote it. A person may open it years later with a newer version of the app, or of goodstate. The store's `merge` throws for an encoded entry whose kind it doesn't know, but it skips without an error an entry of a known kind whose kind or key doesn't fit the schema. An old file read with changed encoding rules could then merge nothing and still look like it worked.

Apps also change their schema between releases. When a remote entry lacks a property the store declares, `Store.merge` gives it its default, which is how app versions with a grown schema sync with older ones ([ADR-35](ADR-35-merge-maps-as-grow-only-maps.md)). It checks only an entry's kind, never a register's value. A string merged into a `number()` property stays a string, an enumeration literal the store dropped stays in the state, and a string merged into an `object()` property is replaced with the object's defaults.

[ADR-13](ADR-13-attach-persistence-and-sync-from-outside-the-store.md) keeps everything outside state handling out of `Store`. The stores already expose `encode`, `merge` and `schema`, which is all a backup needs.

## Decision

We will ship backups as a new package, `@goodstate/backup`, that works from outside the store through `encode`, `merge` and `schema`, like the sync engines. It has no DOM code. Downloading and picking a file stay in each app. The package exports a `Backup` class with static `export(store)` and `import(store, json)` methods.

A backup is one JSON file, indented with tabs, with these keys in this order: `$schema`, `producer`, `produced`, `schema` and `content`. `schema` is the store's schema as JSON Schema 2020-12 with its titles and descriptions. `content` is `store.encode().data` unchanged, the same encoding sync sends between devices.

The `$schema` URL, `https://goodstate.dev/schemas/backup/v1.json`, is the identity of the format. It points to a JSON Schema that describes the wrapper and the encoded entities, shipped in the package as `schemas/v1.json`. Importers compare it as a string and never fetch it. Any change to the wrapper or to how entities are encoded, including a new entity kind, gets a new URL and a new file. A published `schemas/v<n>.json` never changes, so an old backup keeps pointing at the schema that describes it.

`producer` and `produced` follow PDF and HAR. `producer` is the package that wrote the file, and `produced` is the time it did, as an ISO 8601 UTC string. They are for people, agents and debugging. `import` ignores them. We leave out a `creator` naming the app: the embedded schema already explains the data, and the app can name the file.

`import` merges the file into the store, so for each value the newer edit wins, as in sync. It refuses a backup whose `$schema` it doesn't know, and merges nothing in that case.

`import` reads the file's `schema` with `Schema.fromJSONSchema` and accepts it when the store's schema extends it. Walking both schemas from the root, every property in the backup's schema has to exist in the store's with a compatible shape. Objects compare their properties the same way, arrays compare their items, an enumeration may gain literals, and every other shape has to keep its type. The store may add properties at any level, and those get their defaults, as in a new store. Anything else, including a property the store doesn't declare, a literal it doesn't allow or a changed type, throws `BackupSchemaMismatchError` and merges nothing. Titles, descriptions and the order of properties and literals don't count, because the comparison is on shapes.

`import` doesn't check each entry's kind and key against the schema. With the format URL pinning the encoding and the store's schema extending the backup's, every file `export` writes fits, and only a hand-edited file can merge in part. We will not upgrade old backups on import. The schema in the file lets an agent convert one when someone needs it.

## Alternatives considered

**A subpath of the store, `@goodstate/store/backup`, or `export` and `import` methods on `Store`.** Both need no new package and are easy to find. We rejected them because they put file-format code into `@goodstate/store`, against ADR-13, and the methods would repeat `encode` and `merge`, leaving two ways to do the same thing.

**A wrapper, a schema hash and the entries.** The file is smaller and still detects a schema mismatch. We rejected it because nothing in the file would explain its fields, and the file has to be readable.

**A wrapper, the schema, the plain state and the entries.** It is the easiest to read. We rejected it because it holds the data twice and the two copies can disagree. The `data` fields of `content` already hold the plain values, with ordering and tombstones apart in `metadata`, so the plain data comes from keeping each `data` and dropping `metadata`.

**Refusing any schema that differs from the store's.** It's the simplest rule and never merges into a schema the backup wasn't written for. We rejected it because most releases only add properties, so most old backups would stop merging after the first release that changes the schema, although the store would merge them safely.

**Also accepting properties the store doesn't declare.** The store's `conform` keeps such fields hidden, so a backup from before a property was deleted would still merge. We rejected it for now because a schema can't tell a deleted property from a renamed one. After a rename the renamed property would show its default and the old value would stay invisible, so the merge would look like it worked while the person's data went missing. We can relax the rule later without refusing any file that merges today.

**Leaving compatibility to `Store.merge`.** It already conforms remote entries to the schema. We rejected it because it checks only kinds, so a changed scalar type or a dropped literal puts values into the state that its inferred type rules out.

**Checking each entry's kind and key against the schema on merge.** It refuses a hand-edited file that would merge in part. We rejected it because it walks the schema a second time to catch only files `export` never writes.

**Naming the method `merge`.** It says what the method does and matches `Store.merge`. We rejected it because apps offer this feature as export and import, and the method should pair with `export` under the name people look for.

**A pure `parse(text, schema)` that returns the content for the app to pass to `store.merge`.** Both methods would then leave the store alone. We rejected it because it puts `store.merge` into app code, and that should stay a lower-level API that apps don't call.

**Separate `format` and `version` fields instead of a URL.** We rejected them because they repeat what the URL says, and two fields can disagree.

**A readable layout for `content` that differs from the encoding.** We rejected it because it would be a second encoding of every entity kind to keep in step with the first.

## Consequences

Every format change from now on costs a new URL and a new `schemas/v<n>.json`, and the package has to decide which versions `import` still accepts. That is deliberate. It is what keeps an old backup from silently merging nothing.

`import` reads as a restore, but it merges, so a backup can't restore a past state. The documentation has to say so. It can't undo edits or deletions made after the export, because the newer edit wins. Apps that need a rollback will need another feature.

An app that only adds properties and enumeration literals keeps merging its old backups. Any other change is an error, not a conversion. A person whose app deleted, renamed or retyped a property since the export can't merge the old file until the file is converted outside goodstate. We accept this to avoid building an upgrade path before anyone needs it. The same rule refuses a newer backup in an older app whenever the newer schema added something.

A property the backup doesn't have gets its default with the oldest timestamp, so an edit made in the store before or after the merge wins over it. A person who expected the backup to fill the new property finds the default instead.

The format schema has to be served at its `$id` URL for editors and agents to resolve it. A static site on `goodstate.dev` does that and copies each versioned file from the package, which stays the only source. A test validates real exports against `schemas/v1.json`, so the file can't drift from the encoding.

`@goodstate/backup` joins the fixed version group, so the `producer` version in a file matches the other `@goodstate/*` packages. Apps get the feature by installing one package, and `@goodstate/store` doesn't change.
