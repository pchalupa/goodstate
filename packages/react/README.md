# @goodstate/react

[React](https://react.dev/) hook that reads a store and re-renders on change.

The package ships two agent skills in `skills/`: `goodstate-react` teaches coding agents to add screens, lists and edit forms with the hook, and `goodstate-react-setup` teaches them to create the store module and connect its sync engines.

## Installation

```sh
npm install @goodstate/react @goodstate/store @goodstate/schema
```

## Usage

Create the store once at module level, read it with `useQuery` and write to it with `store.mutate`.

```tsx
import { useQuery } from "@goodstate/react";
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";

const schema = new Schema({ todos: array(object({ id: string(), title: string() })) });

export const store = new Store(schema);

function TodoCount() {
	const count = useQuery(store, (data) => data.todos.length);

	return (
		<button onClick={() => store.mutate((draft) => void draft.todos.push({ id: crypto.randomUUID(), title: "New" }))}>
			{count}
		</button>
	);
}
```

`useQuery` re-renders only when the selected value changes. Pass `store` to a sync engine to persist or share the state.
