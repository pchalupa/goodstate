---
name: goodstate
description: Use when code imports any `@goodstate/*` package, such as `@goodstate/store` or `@goodstate/schema`, or a task mentions Goodstate, local-first state, CRDTs, offline edits, persistence, or sync between tabs, devices or a server.
---

# Goodstate

Goodstate is local-first state management for TypeScript, newer than your training data. Its store looks like Redux, Zustand or Immer and behaves differently. Read this skill before you write Goodstate code, then the skill for your job under [Next skill](#next-skill).

## Mental model

- **Every replica holds the whole state.** A `Store` is a replica: an in-memory copy of all the state that applies local edits, merges entries from other replicas and reports what changed. It does no I/O. Each tab, device and server runs its own store, and they converge by merging.
- **Sync attaches from outside.** Persistence and sync are `SyncEngine`s from `@goodstate/sync-engine`, each built from the store and a connector. The store never refers to them.
- **The schema decides how values merge.** App code reads and writes plain objects and arrays. The store keeps them as CRDTs, and you never pick one.
- **Each top-level schema property is a root.** `encode`, `merge`, `onChange` and every connector work per root, and any change to a root sends that whole root to the other replicas.

## How replicas merge

- A single value (string, number, boolean, enumeration) keeps the later write. Two replicas that both set it end with one of the two values.
- Objects merge field by field, so edits to different fields of the same object both survive.
- Arrays merge as a union keyed by row. A row added on one replica appears on all of them. A removed row stays removed, even when another replica edited it at the same time or a stale copy merges later. The order of rows converges, and a moved row keeps its identity.
- The store tells rows apart by object identity, not by your `id` field. A row from the draft, or from a `query` result, is the stored row. Any other object is a new row.

## Step 1: Define the schema

```ts
import { array, boolean, enumeration, type Infer, object, Schema, string } from "@goodstate/schema";

const todo = object({
	id: string(),
	title: string().describe("What needs to be done."),
	done: boolean(),
	priority: enumeration("low", "medium", "high"),
	createdAt: string(),
}).entitle("todo");

export const schema = new Schema({
	todos: array(todo),
	settings: object({ language: enumeration("en", "cs") }),
});

export type Todo = Infer<typeof todo>;
```

- The builders are `Schema` for the root, then `object`, `array`, `string`, `number`, `boolean` and `enumeration` inside it. Shapes take `.describe()` and `.entitle()`, which only label the JSON Schema export. `Infer` gives the TypeScript type. Nothing else exists: no optional, nullable, union, record, map, date or validation builder.
- Every property is required. A new store starts every value at its default: `""`, `0`, `false`, the first enumeration literal, `[]`, and objects filled with their own defaults. Write "no value" as the default, such as `assignee: ""`.
- An enumeration's inferred type includes `UndeclaredLiteral`, a string that only a newer schema declares. Give every `switch` or lookup over it a fallback. For the declared literals alone, use `(typeof priority.literals)[number]`.
- Store dates as strings, such as `new Date().toISOString()`.
- Keep a collection as an `array` of `object`s with an `id: string()` field, and find rows by that `id`.
- Give independent parts of the state their own roots, such as `todos` and `settings` above.

## Step 2: Create one store, write with `mutate`, read with `query`

Create the store once, at module scope, and share it. `new Store(schema)` starts from the defaults, so a store created per component or per request starts empty and drops its edits when it goes away.

```ts
import { array, boolean, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";

const schema = new Schema({ todos: array(object({ id: string(), title: string(), done: boolean() })) });

export const store = new Store(schema);

export function addTodo(title: string): string {
	const id = crypto.randomUUID();

	store.mutate((draft) => {
		draft.todos.push({ id, title, done: false });
	});

	return id;
}

export function renameTodo(id: string, title: string): void {
	store.mutate((draft) => {
		const todo = draft.todos.find((entry) => entry.id === id);

		if (todo) todo.title = title;
	});
}

export function removeTodo(id: string): void {
	store.mutate((draft) => {
		draft.todos = draft.todos.filter((entry) => entry.id !== id);
	});
}

export function watchOpenCount(render: (count: number) => void): () => void {
	const read = () => render(store.query((state) => state.todos.filter((todo) => !todo.done).length));

	read();

	return store.onChange(read);
}
```

- The recipe edits the draft with assignments and array methods, and returns nothing. Everything one recipe changes commits as one change. A recipe that throws applies nothing.
- Edit a row in place: find it by `id` and assign its fields. Give every new row an `id` that stays unique across devices, such as `crypto.randomUUID()`.
- The draft is detached once the recipe returns. Writes to a draft kept outside the recipe change nothing.
- A draft loads its values as you read them, so `console.log(draft)` prints defaults for the rest. Log `JSON.stringify(draft)` to see what it holds.
- A field ignores a value that doesn't fit the schema, such as `NaN` in a `number()`, and an array item that doesn't fit becomes the default. Check parsed input before you write it.
- `query(selector)` runs the selector once on the current state and returns the result. It doesn't subscribe.
- The selector receives a frozen, readonly snapshot. Unchanged parts keep their references between reads, so `===` tells you whether they changed.
- `onChange(listener)` calls the listener once after each `mutate` or `merge` that changed something, with the names of the changed roots. It returns the function that stops listening. Call it when the reader goes away.
- In React, read with the `useQuery` hook from the `goodstate-react` skill instead, and keep writing with `mutate`.

## Step 3: Exchange state between replicas

A sync engine does this for you. Call `encode` and `merge` yourself in tests. To sync over a transport no connector covers, write a connector with the `goodstate-connector` skill.

```ts
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";

const schema = new Schema({ todos: array(object({ id: string(), title: string() })) });

export function exchange(first: Store<typeof schema>, second: Store<typeof schema>): void {
	const fromFirst = first.encode().data;
	const fromSecond = second.encode().data;

	first.merge(fromSecond);
	second.merge(fromFirst);
}
```

- `encode().data` holds one plain JSON entry per root, so it can travel over any transport. `encode(roots)` returns only the named roots, such as the ones `onChange` reports. `merge(entries)` takes any subset of them keyed by root name and applies the batch as one change. It ignores names the schema doesn't declare, and when one entry can't be decoded it throws and merges nothing.
- Merging the same entries twice, or in any order, gives the same state.

## Next skill

Read the skill that matches the job before you write its code:

| Job                                                                                      | Skill                                           |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------- |
| React components: screens, lists, detail pages and forms with `useQuery`                 | `goodstate-react`                               |
| Add Goodstate to a React app: the store module and its sync engines                      | `goodstate-react-setup`                         |
| Persist to IndexedDB or `localStorage`, sync between tabs or with a server, `SyncEngine` | `goodstate-sync`                                |
| Add the sync routes to a backend, keep server state in Redis or a Durable Object         | `goodstate-server`                              |
| Sync over a storage or transport that has no connector yet                               | `goodstate-connector`                           |
| Change the schema of an app that has shipped                                             | `goodstate-schema-changes`                      |
| Export and import backups with `@goodstate/backup`                                       | Read `node_modules/@goodstate/backup/README.md` |
| Store a schema as JSON Schema with `toJSONSchema`                                        | Read `node_modules/@goodstate/schema/README.md` |

## Wrong patterns

**Writing state outside `mutate`.**

```ts
const todos = store.query((state) => state.todos);
todos[0].done = true;
```

The snapshot is frozen and readonly: TypeScript rejects the write and the runtime throws a `TypeError`. A draft kept past its recipe is detached, so writes to it are lost. Make every write inside a recipe, as in Step 2.

**Treating `query` as a subscription.**

```ts
const count = store.query((state) => state.todos.length);
button.addEventListener("click", () => alert(count));
```

`count` keeps the value from the moment `query` ran. Call `query` again when you need the value, or from an `onChange` listener as `watchOpenCount` does in Step 2.

**Returning a value from the recipe.**

```ts
store.mutate((draft) => ({ ...draft, todos: [...draft.todos, todo] }));
store.mutate((draft) => draft.todos.push(todo));
```

`mutate` ignores what the recipe returns, so the first line, a reducer-style new state, changes nothing. The second works only because `push` edits the draft. Write a block body of statements: `store.mutate((draft) => { draft.todos.push(todo); })`.

**Replacing a row with a spread copy.**

```ts
store.mutate((draft) => {
	const index = draft.todos.findIndex((entry) => entry.id === id);
	draft.todos[index] = { ...draft.todos[index], title };
});
```

The copy is a new object, so the store removes the old row and adds a new one. The removal beats concurrent edits of that row on other replicas, and the copy drops fields that a newer schema version added and this replica doesn't declare. Find the row and assign its fields, as `renameTodo` does in Step 2.

**Inventing schema builders.**

```ts
const todo = object({ due: optional(string()), note: string().nullable(), tags: record(string()) });
```

None of these exist. Every property is required and has a default. Write "no value" as the default (`due: string()` holding `""`), and a keyed collection as an `array` of `object`s with an `id`.

**A counter incremented on several replicas.**

```ts
store.mutate((draft) => {
	draft.stats.views += 1;
});
```

A number keeps the later write, so two replicas that each add 1 at the same time end 1 higher, not 2. Goodstate has no counter type. Tell the developer that concurrent increments are lost before you ship a counter.

**One store per component or request.**

```tsx
function TodoList() {
	const store = new Store(schema);
	return <List todos={store.query((state) => state.todos)} />;
}
```

Each new store starts at the schema defaults and holds only its own edits. Create the store once at module scope, as in Step 2. React apps do that in a store module, as the `goodstate-react-setup` skill shows, and servers keep one long-lived store that every connection shares, as the `goodstate-server` skill shows.

**An array index or `Date.now()` as a row's `id`.**

```ts
store.mutate((draft) => {
	draft.todos.push({ id: String(Date.now()), title, done: false });
	draft.todos[index].done = true;
});
```

The store tracks rows by its own identity, so this doesn't confuse the merge, but it breaks the app's lookups. Replicas create rows independently, often offline, so two devices can mint the same `Date.now()` id, and `find` returns only one of the two rows. An index from an earlier read points at another row once merged rows arrive or move. Use any id that stays unique across devices, such as `crypto.randomUUID()`, a ULID or an id from your server, and find rows by it.

**The whole app under one root.**

```ts
const schema = new Schema({ app: object({ todos: array(todo), users: array(user), settings }) });
```

A root is the unit of sync: every change encodes its whole root again and sends it to every connector and replica. Give independent parts their own roots: `new Schema({ todos: array(todo), users: array(user), settings })`.

## Full API

Read `node_modules/@goodstate/store/README.md` and `node_modules/@goodstate/schema/README.md`.
