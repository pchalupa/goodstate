---
"@goodstate/react": major
---

Create the store with `new Store(schema)` and pass it to `useQuery`, which is now exported from `@goodstate/react`. `createStore`, `ReactStore` and `useMutation` are removed, so there is one way to create a store and one way to write to it.

Install `@goodstate/store` yourself, because `@goodstate/react` no longer depends on it. Then create the store in your store module, pass it to each `useQuery` call and write with `store.mutate`:

```tsx
// Before
import { createStore } from "@goodstate/react";

const { store, useQuery, useMutation } = createStore(schema);
const language = useQuery((data) => data.language);
const mutate = useMutation();

mutate((draft) => {
	draft.language = "cs";
});

// After
import { useQuery } from "@goodstate/react";
import { Store } from "@goodstate/store";

const store = new Store(schema);
const language = useQuery(store, (data) => data.language);

store.mutate((draft) => {
	draft.language = "cs";
});
```

Selectors return the same results and components re-render exactly as often. Call `mutate` on the store: `const { mutate } = store` compiles but throws when you call it.

A component can now take its store as a prop. Type the prop as `Store<typeof schema>`, or as the new `Queryable<State>` when the component needs only part of the state.
