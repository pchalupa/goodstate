---
author: Petr Chalupa
date: 2026-12-29
---

# ADR-45: Pass the store to the React hook

Amends [ADR-13](ADR-13-attach-persistence-and-sync-from-outside-the-store.md) and [ADR-30](ADR-30-construct-sync-engines-with-new.md).

## Context

[ADR-30](ADR-30-construct-sync-engines-with-new.md) made `new` the one way to build a store and its sync engines, with one exception. `createStore(schema)` in [`@goodstate/react`](../../packages/react/src/index.ts) stayed a factory, because it returned hooks as well as a store. An app could then create a [`Store`](../../packages/store/src/store.ts) in two ways, and which one it used depended on whether it rendered with React. Two tests in the [React example](../../examples/react) called `createStore(schema)` only to take its `.store` as a second replica.

The hooks `createStore` returned were bound to the store it had just created. They couldn't read a store that came from somewhere else, so a component couldn't take its store as a prop.

Every other package that works with a store takes one the app has already built, typed by a small interface of its own: `Replica` in [`@goodstate/sync-engine`](../../packages/sync-engine/src/replica.ts), `BackupStore` in [`@goodstate/backup`](../../packages/backup/src/backup.ts) and `Inspectable` in [`@goodstate/react-devtools`](../../packages/react-devtools/src/inspectable.ts). `@goodstate/react` was the only package that needed `@goodstate/store` at runtime.

Only one of the two hooks needed React. `useQuery` subscribed the component to the store. `useMutation` returned a function that called `store.mutate` and did nothing with React.

We've had separate steps before. Until version 3.0.0 an app called `createStore(schema)` and then `use(store)`, which returned the hooks. We merged the two so that hooks no longer needed a setup call of their own.

## Decision

We will remove `createStore`, so `new Store(schema)` is the only way to create a store, and pass the store to the hook that reads it:

```tsx
import { useQuery } from "@goodstate/react";
import { Store } from "@goodstate/store";

export const store = new Store(schema);

function Language() {
	const language = useQuery(store, (state) => state.language);
	const handleClick = () =>
		store.mutate((draft) => {
			draft.language = "cs";
		});

	return <button onClick={handleClick}>{language}</button>;
}
```

`useQuery(store, selector)` is a plain function, so there's nothing to set up before a component can call it. It accepts any `Queryable`, an interface with only `query` and `onChange`, and `@goodstate/react` no longer depends on `@goodstate/store`.

We will remove `useMutation` too. Components write with `store.mutate`, the same call as in code outside React.

Other libraries pass the store first as well. As of December 2026, [Zustand](https://zustand.docs.pmnd.rs/reference/hooks/use-store) has `useStore(store, selector)`, and [TanStack Store](https://tanstack.com/store/latest/docs/framework/react/quick-start) and [XState Store](https://stately.ai/docs/xstate-store) have `useSelector(store, selector)`.

## Alternatives considered

**Bind the hooks in a second step, `createHooks(store)`.** It would return `useQuery` and `useMutation` for a store the app created. Components would stay as they were, and our two example apps would change in 4 files instead of 25. We rejected it because it brings back the setup call that 3.0.0 removed, and each hook would still read only one store.

**A subclass, `new ReactStore(schema)`, with the hook as a method.** Components would import one name and call `store.useQuery(selector)`. We rejected it because it's a second class that creates a store, which is the problem we set out to fix. It also couldn't read a store that code outside React created with `new Store(schema)`.

**A provider that puts the store into React context.** Components would call `useQuery(selector)` without importing the store, and a test could render them with another one. We rejected it because a context exported by the library can't know the app's schema, so selectors would lose their types. A factory such as `createStoreContext(schema)` would keep them, but every app would have to call it first, which is the setup call again.

**Keep `useMutation(store)` next to `useQuery(store, selector)`.** Reads and writes would look alike, and the function it returned could be passed around on its own. We rejected it because that doesn't justify a hook that does nothing with React, and it would leave two ways to write.

## Consequences

This is a breaking change to `@goodstate/react`. A React app installs `@goodstate/store` itself, creates the store with `new Store(schema)`, passes it to every `useQuery` call and replaces the function from `useMutation()` with `store.mutate`.

Calls get longer, and a component that reads the store imports two names instead of one: the hook from `@goodstate/react` and the store from the app's module. We accept that, because each call now says which store it reads.

A component can take its store as a prop, and one tree can read several stores. `useQuery` moves its subscription when it receives a different store. A component that calls `new Store(schema)` in its body therefore gets a new, empty store on every render, so the docs and the [setup skill](../../packages/react/skills/goodstate-react-setup/SKILL.md) tell apps to create it once at module level.
