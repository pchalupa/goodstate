# @goodstate/react

Read a store with `useQuery`. React re-renders the component when the selected value changes.

## Installation

Use [React 19](https://react.dev/).

```sh
npm install @goodstate/react @goodstate/store @goodstate/schema
```

## Usage

Create the store once outside the component. Render `<TodoCount />` and click the button to change the count from 0 to 1.

```tsx
import { useQuery } from "@goodstate/react";
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";

const schema = new Schema({ todos: array(object({ id: string(), title: string() })) });
const store = new Store(schema);

function addTodo() {
	store.mutate((draft) => {
		draft.todos.push({ id: crypto.randomUUID(), title: "New" });
	});
}

export function TodoCount() {
	const count = useQuery(store, (state) => state.todos.length);

	return <button onClick={addTodo}>{count}</button>;
}
```

Changing a title leaves the count unchanged. To persist or share edits, connect the same store to a [sync engine](https://github.com/pchalupa/goodstate/tree/main/packages/sync-engine).

[Agent skills](https://github.com/pchalupa/goodstate#agent-skills) · `goodstate-react` · `goodstate-react-setup`
