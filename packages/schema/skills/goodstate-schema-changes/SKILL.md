---
name: goodstate-schema-changes
description: Use when changing the schema of a Goodstate app that has shipped, such as a schema change, adding a field or property, renaming, deprecating or removing a field, changing a type, adding an enumeration (enum) value, a migration, or whether old backups still import after a schema change.
---

# Goodstate schema changes

Read the `goodstate` skill first: it teaches the schema, the store and how replicas merge, and this skill assumes all three. Goodstate has no migrations and none are planned. It supports adding properties, and it passes values it doesn't know through, with the limits below. It can't rename, retype or remove a property in data that already exists, and you must not build a way around that. Deprecate the property instead, the way GraphQL schemas do: keep it declared and add its replacement beside it.

## Mental model

- **Old and new builds run side by side.** Replicas, servers and backups on different schema versions keep merging. A schema change has to be safe for all of them, not only for the build you ship.
- **Merging never checks values against the schema.** The store checks an entry's kind (object, array or single value), never a value. An enumeration literal the schema doesn't declare stays in the state and reads as it is, typed as `UndeclaredLiteral`. Any other single value of the wrong type reads as the default, while the stored value keeps syncing until a build writes another value.
- **Undeclared nested fields survive but stay hidden.** A build keeps and re-encodes fields inside a root that its schema doesn't declare, though `query` and `mutate` never show them. Because old builds store and forward them, a field can never be removed from the data. Undeclared top-level properties (roots) do not survive: `merge` ignores them.
- **A missing field reads as its default.** The default carries the epoch timestamp, so any real write beats it.

## Decide which change it is

| Change                                           | What to do                                                                                                                                                                           |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Add a property, an object or an array row field  | Safe. Follow Step 1.                                                                                                                                                                 |
| Add a top-level property (a new root)            | Old builds and a server on the old schema ignore it. It syncs only through replicas whose schema declares it, so declare it on the server before the new root syncs between devices. |
| Add an enumeration literal                       | Merges everywhere. Follow Step 2 so no build crashes on it.                                                                                                                          |
| Rename, change the type of, or remove a property | Stop. Deprecate it as in Step 3. Never edit or remove the old property.                                                                                                              |
| Remove an enumeration literal                    | Stop, like a removal. Keep it declared and stop offering it for new values. Backup import rejects a removal.                                                                         |

## Step 1: Add properties

Add the property to the schema and nothing else. There is no migration step.

```ts
import { array, boolean, enumeration, object, Schema, string } from "@goodstate/schema";

export const schema = new Schema({
	notes: array(
		object({
			id: string(),
			title: string(),
			pinned: boolean(),
			summary: string(),
			state: enumeration("draft", "published"),
		}),
	),
});
```

`summary` is the new property. What happens next:

- **A new build reading old data** sees `summary` as `""` on every existing row. The schema has no optional form, so write "no value" as the default and handle `""` in the UI.
- **An old build keeps the new field.** It doesn't show `summary` in `query` or `mutate`, but it keeps it, re-encodes it and passes it on to the server and other replicas. This holds only while the old build edits rows in place: `note.title = title`. Replacing a row with a spread copy drops fields the build doesn't declare.
- **Backup import fills it.** A backup written before the change imports into the new schema, and the missing property takes its default.
- **A tag value is data.** Adding `"urgent"` to a `labels: array(string())` changes no schema. Adding it as an enumeration literal does, so follow Step 2.

## Step 2: Tolerate unknown enumeration literals

A new literal merges without error, so an older build holds a value its schema doesn't declare. Code that indexes by the literal fails: a kanban board that groups tickets with `columns[ticket.status].push(...)` crashes on a `review` status it doesn't know. Write every consumer of an enumeration so it handles a value it doesn't declare, even when you add no literal today.

`Infer` includes such a value as `UndeclaredLiteral`. Key lookup objects by the declared literals, `(typeof status.literals)[number]`, and TypeScript rejects an unchecked `columns[ticket.status]`. Keyed by `Infer`, the same crash compiles.

```ts
import { enumeration, type Infer } from "@goodstate/schema";

const status = enumeration("backlog", "todo", "in-progress", "done");

export type Status = (typeof status.literals)[number];

export interface TicketColumns {
	known: Record<Status, string[]>;
	other: string[];
}

export function groupByStatus(tickets: ReadonlyArray<{ id: string; status: Infer<typeof status> }>): TicketColumns {
	const known: Record<Status, string[]> = { backlog: [], todo: [], "in-progress": [], done: [] };
	const other: string[] = [];

	for (const ticket of tickets) {
		const column = status.literals.find((literal) => literal === ticket.status);

		if (column) {
			known[column].push(ticket.id);
		} else {
			other.push(ticket.id);
		}
	}

	return { known, other };
}
```

- Narrow with `literals.find`, which returns a declared literal or `undefined`. After `ticket.status === "todo"`, the type still includes `UndeclaredLiteral`.
- Render the `other` bucket somewhere, such as an "Other" column, so the row doesn't vanish.
- Don't rewrite an unknown value to a known one. An edit that leaves the field alone keeps the value on every replica.
- The same goes for lookups such as `labels[ticket.status]` and for `switch` statements, which need a default branch. An exhaustive `never` check doesn't compile, because `UndeclaredLiteral` is always left over.

## Step 3: Deprecate instead of renaming, retyping or removing

These aren't supported. A renamed or retyped property leaves existing data under a name or type the new schema no longer describes, and merge checks no values to catch it. `Backup.import` rejects such a schema with `BackupSchemaMismatchError`. Nothing in Goodstate tests a migration, so don't write one.

1. **Stop.** Don't edit the old property in the schema, the data or the app code.
2. **Tell the developer.** Say that Goodstate can add properties but can't rename, retype or remove one in shipped data, and name the effect: old devices, the server and old backups would disagree with the new schema.
3. **Offer to deprecate the old property and add a new one beside it.** For "rename `title` to `heading`", offer to add `heading`, keep `title` declared, and mark `title` deprecated:

```ts
import { array, object, Schema, string } from "@goodstate/schema";

export const schema = new Schema({
	notes: array(
		object({
			id: string(),
			/** @deprecated Write `heading`. Old builds and backups still hold `title`. */
			title: string(),
			heading: string(),
		}),
	),
});
```

The comment tells people and agents reading the schema to stop writing `title`. Editors don't reliably flag its uses through `Infer`, especially on array rows, so also search the app for writes to it. For a removal, deprecate the property and add nothing.

New code writes `heading`. Existing rows keep their text in `title` and read `""` for `heading`, and nothing copies the old value across. The two properties also diverge across versions: edits to `heading` never show on old builds, and edits old builds make to `title` never reach `heading`. Ask the developer how the UI should treat a row that has only `title`, such as showing `title` while `heading` is empty. Don't write a loop that copies one property to the other on startup.

4. **Do the safe parts of the request**, such as adding a property (Step 1) or a literal (Step 2). Leave the rename until the developer answers.

## Wrong patterns

**Renaming a property in place.**

```ts
const note = object({ id: string(), heading: string() });
```

The data already holds `title`. Replicas on the old schema keep writing it, the server keeps it, and old backups fail to import with `BackupSchemaMismatchError`. The new `heading` starts at `""`. Keep `title`, deprecate it and add `heading` beside it, as in Step 3.

**Changing a property's type.**

```ts
const ticket = object({ id: string(), estimate: string() });
```

When `estimate` was a `number()`, merge checks only the entry's kind, so existing rows still store numbers. New builds read them as `""`, and old builds keep writing numbers. Deprecate `estimate` and add `estimateLabel: string()` beside it.

**Writing a migration function.**

```ts
store.mutate((draft) => {
	for (const note of draft.notes) note.heading = note.title;
});
```

Nothing in Goodstate versions the data, records which replica has migrated or tests a migration. A device that comes online later with stale data runs the loop too, and its copies carry newer timestamps that overwrite edits made elsewhere. Text an old replica writes to `title` afterwards is never copied. Tell the developer about the limit instead.

**Indexing a fixed object by an enumeration value.**

```ts
const columns: Record<Status, string[]> = { backlog: [], todo: [], done: [] };

for (const ticket of tickets) columns[ticket.status].push(ticket.id);
```

This compiles when `Status` is `Infer<typeof status>`. An undeclared literal makes `columns[ticket.status]` `undefined`, and the `TypeError` takes the whole screen down. Group as `groupByStatus` does in Step 2.

**Adding a field "temporarily", or expecting old builds to drop what they don't know.**

```ts
const note = object({ id: string(), title: string(), experiment: string() });
```

Old builds store and forward fields they don't declare, and a field can never be removed from the data, so a field you add "for now" stays in every replica and backup, and old devices don't discard it. Add only fields you will keep. For row edits that keep hidden fields, see the spread-copy wrong pattern in the `goodstate` skill.

**Removing a property or an enumeration literal.**

```ts
const state = enumeration("draft", "published");
```

When `"cancelled"` has been in the schema, old rows, replicas and backups still hold it, and `Backup.import` throws `BackupSchemaMismatchError`. Keep the literal declared and stop offering it for new values. Deprecate a property as in Step 3.

## Full API

Read `node_modules/@goodstate/schema/README.md`. For exporting and importing backups, read `node_modules/@goodstate/backup/README.md`.
