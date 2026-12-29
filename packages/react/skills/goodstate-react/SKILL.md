---
name: goodstate-react
description: Use when writing React components that read a Goodstate store with `useQuery` from `@goodstate/react` or write it with `store.mutate`, such as adding a screen, a list, a detail page or an edit form to an app that already has a store. To add Goodstate to a React app or connect its sync engines, use `goodstate-react-setup`.
---

# Goodstate in React components

`@goodstate/react` is one hook, `useQuery`, which reads a Goodstate store. Components write to the store itself. There is no provider, no action and no reducer. The `goodstate` skill teaches the schema, `mutate` and how replicas merge. Read it before you change the schema or write anything beyond the samples here.

## Mental model

- **The app has one store module.** It creates the `store` with `new Store(schema)` and connects the sync engines. Components import the `store` from that module and `useQuery` from `@goodstate/react`. The store lives outside React, before the first render and after the last unmount.
- **`useQuery(store, selector)` subscribes to the selected value.** The selector runs on every store change and whenever the component renders with a new selector. A store change re-renders the component only if the result differs from the last one by `equal` in `@goodstate/react`: arrays by length and items, plain objects by keys and values, and everything else, such as a `Map`, a `Date` or a class instance, by reference. When the result is equal, `useQuery` returns the previous result, so a selector can build a new array or object without causing renders.
- **A row is its object.** Replicas merge edits per row and per field. Edit the row you find by `id` in the draft. Replacing it with a copy makes a new row, and edits other replicas made to the old one are lost.

## Step 1: Find the store

Search the client code for `new Store(` from `@goodstate/store`. The module that calls it, often `store.ts`, exports the `store`. Import it from there, and never create a second store for a new screen. With no such module, the app doesn't use Goodstate yet: follow the `goodstate-react-setup` skill first.

When a screen needs data the schema lacks, add properties to the schema in that module. If the app has shipped, read the `goodstate-schema-changes` skill first: adding is safe, but renaming, removing or changing a type is not.

## Step 2: Lists and rows

```tsx
import { useQuery } from "@goodstate/react";
import { useState } from "react";

import { store } from "./store";

export function TodoList() {
	const ids = useQuery(store, (data) => data.todos.map((todo) => todo.id));
	const open = useQuery(store, (data) => data.todos.filter((todo) => !todo.done).length);
	const [title, setTitle] = useState("");

	const add = () => {
		store.mutate((draft) => {
			draft.todos.push({ id: crypto.randomUUID(), title, done: false });
		});
		setTitle("");
	};

	return (
		<section>
			<input value={title} onChange={(event) => setTitle(event.target.value)} />
			<button onClick={add}>Add</button>
			<p>{open} open</p>
			<ul>
				{ids.map((id) => (
					<TodoRow key={id} id={id} />
				))}
			</ul>
		</section>
	);
}

function TodoRow({ id }: { id: string }) {
	const todo = useQuery(store, (data) => data.todos.find((entry) => entry.id === id));

	if (!todo) return null;

	const toggle = () => {
		store.mutate((draft) => {
			const row = draft.todos.find((entry) => entry.id === id);

			if (row) row.done = !row.done;
		});
	};

	const move = (offset: number) => {
		store.mutate((draft) => {
			const from = draft.todos.findIndex((entry) => entry.id === id);

			if (from === -1) return;

			const [row] = draft.todos.splice(from, 1);

			if (row) draft.todos.splice(Math.max(0, from + offset), 0, row);
		});
	};

	const remove = () => {
		store.mutate((draft) => {
			draft.todos = draft.todos.filter((entry) => entry.id !== id);
		});
	};

	return (
		<li>
			<input type="checkbox" checked={todo.done} onChange={toggle} />
			{todo.title}
			<button onClick={() => move(-1)}>Up</button>
			<button onClick={() => move(1)}>Down</button>
			<button onClick={remove}>Delete</button>
		</li>
	);
}
```

- Write with `store.mutate` in handlers. It isn't a hook, so a component that only writes doesn't subscribe to the store. A recipe edits the draft and returns nothing.
- The `id` field is the app's, not the store's: the store tracks rows by its own identity. Generate it any way that stays unique across devices, such as `crypto.randomUUID()`, a ULID or an id from your server. Replicas add rows offline, so `Date.now()` can collide, and an array index changes when rows move.
- Select the narrowest value a component renders: a field, a count or a list of ids. `TodoList` re-renders only when a row is added, removed or moved, or the open count changes, and an edit to one title re-renders that `TodoRow` alone. A selector that returns `data.todos` re-renders on every change to any row. A parent's render still renders its children.
- Reorder with `splice` as in `move`, and check `findIndex` for `-1` first: another replica may have removed the row.

## Step 3: A detail screen

After a reload, the saved state merges into the store a moment after the first render. Until then `find(id)` returns `undefined` for a row that exists, so a screen that redirects, shows "not found" or opens a create form on `undefined` misfires. Render a neutral message while the row is missing, and let `useQuery` render the row when it arrives:

```tsx
import { useQuery } from "@goodstate/react";

import { store } from "./store";
import { TitleField } from "./title-field";

export function TodoScreen({ id }: { id: string }) {
	const exists = useQuery(store, (data) => data.todos.some((todo) => todo.id === id));

	if (!exists) return <p>This todo isn't on this device yet, or it was deleted.</p>;

	return <TitleField key={id} id={id} />;
}
```

- A missing row is never final: another tab or the server can still deliver it, and then `exists` turns true. Don't redirect or create a row.
- To skip the message after a reload, the app can await the persistence engine's `ready()` before it renders, as the `goodstate-react-setup` skill notes.
- The same message covers a row another replica deletes while the screen is open. To close the screen instead, navigate from an effect when `exists` turns false after it was true.

## Step 4: Edit forms

Write toggles, selects and checkboxes on change, as `toggle` does. A text field keeps a local draft only while it has focus, shows the store value otherwise, and writes the changed field on blur:

```tsx
import { useQuery } from "@goodstate/react";
import { useState } from "react";

import { store } from "./store";

export function TitleField({ id }: { id: string }) {
	const title = useQuery(store, (data) => data.todos.find((todo) => todo.id === id)?.title ?? "");
	const [editing, setEditing] = useState<{ from: string; value: string }>();

	const save = () => {
		if (editing === undefined) return;

		const next = editing.value.trim();

		setEditing(undefined);

		if (next === "" || next === editing.from) return;

		store.mutate((draft) => {
			const row = draft.todos.find((todo) => todo.id === id);

			if (row) row.title = next;
		});
	};

	return (
		<input
			value={editing?.value ?? title}
			onFocus={() => setEditing({ from: title, value: title })}
			onChange={(event) => setEditing({ from: editing?.from ?? title, value: event.target.value })}
			onBlur={save}
		/>
	);
}
```

- Edits from other tabs show up in every field the user isn't typing in. `save` writes only when the user changed the text since focus, so leaving an untouched field never overwrites another replica's newer title. Key the field by `id`, as `TodoScreen` does, so a draft never carries over to another row. Assign only the fields that changed, one by one, on the row found in the draft. With a form library, pass the query result as its live values and keep dirty fields, as `useForm({ values, resetOptions: { keepDirtyValues: true } })` does in React Hook Form.

## Step 5: Tests

Render components against the app's own store module, and reset the roots a test uses in `beforeEach`, such as `store.mutate((draft) => { draft.todos = []; })`. To test a change from another replica, create a second `Store` of the same schema, merge the app store's `encode().data` into it, edit it, and merge its `encode().data` back into the app's store inside `act`.

## Wrong patterns

**Creating a store in a component, or a second store for a screen.**

```tsx
function TodoList() {
	const store = new Store(schema);
	const todos = useQuery(store, (data) => data.todos);
	return <List todos={todos} />;
}
```

Every render creates a new, empty store that no engine loads or syncs, so the list shows no state and drops its edits. Import the `store` from the app's store module, as in Step 1.

**Saving a form with a spread copy.**

```tsx
store.mutate((draft) => {
	const index = draft.todos.findIndex((todo) => todo.id === id);
	draft.todos[index] = { ...draft.todos[index], ...values };
});
```

The copy is a new row, so edits another replica made to the old row are lost. Assign the changed fields on the row found by `id`, as `save` does in Step 4.

**Copying query results into `useState`.**

```tsx
const [todos, setTodos] = useState(useQuery(store, (data) => data.todos));
```

`useState` keeps the first value forever, so the component never shows an edit from another tab, IndexedDB or a server. Use the `useQuery` result directly. A text field drafts only while it has focus, as in Step 4.

**Mutating a `useQuery` result.**

```tsx
const todo = useQuery(store, (data) => data.todos[0]);
todo.done = true;
```

The result is a frozen snapshot. TypeScript rejects the write and the runtime throws a `TypeError`. Write through `store.mutate`, as `toggle` does in Step 2.

**Redux and Zustand idioms.**

```tsx
dispatch({ type: "todos/add", todo });
```

There is no provider, no action, no reducer and no `useDispatch`. Write with `store.mutate`, inside and outside components, and query with `useQuery`.

**Reading with `store.query` in render.**

```tsx
const todos = store.query((data) => data.todos);
```

In render this reads only when something else re-renders the component, so it goes stale. Use `useQuery`. `store.query` suits one-off reads in event handlers and non-React code.

## Full API

Read `node_modules/@goodstate/react/README.md`.
