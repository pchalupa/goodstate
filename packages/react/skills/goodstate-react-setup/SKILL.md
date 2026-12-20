---
name: goodstate-react-setup
description: Use when adding Goodstate to a React app with `createStore` from `@goodstate/react`, such as creating the store module, connecting its sync engines, or deciding where engines connect.
---

# Setting up Goodstate in a React app

This skill sets up the one module that owns the store and its sync engines. To write components against it, use the `goodstate-react` skill. The `goodstate` skill teaches the schema, and the `goodstate-sync` skill covers the engines and connectors in depth.

## Mental model

- **`createStore(schema)` returns the store and its hooks together.** `store` is the `Store` from `goodstate`, `useQuery` reads it and `useMutation` writes it. The hooks belong to that one store, so the app creates it once and every component imports the hooks from its module.
- **The store lives outside React.** The module body runs once, when the app first imports it, so the store exists before the first render and after the last unmount. There is no provider: rendering any component that imports the hooks is enough.
- **Engines attach to the store, not to components.** The store never refers to them, and neither do components. Engines live at module scope for as long as the page.
- **An engine syncs every root of its store.** It loads and pushes the whole store, so it can't sync part of one, such as only the project on screen.

## Step 1: Create the store module

Put the schema, the store, its engines and the hook exports in one module, such as `store.ts`. A schema shared with a server can live in its own module and be imported here.

```ts
import { BroadcastConnector } from "@goodstate/broadcast-connector";
import { IndexDbConnector } from "@goodstate/indexdb-connector";
import { createStore } from "@goodstate/react";
import { array, boolean, object, Schema, string } from "@goodstate/schema";
import { SyncEngine } from "@goodstate/sync-engine";

const schema = new Schema({
	todos: array(object({ id: string(), title: string(), done: boolean() })),
});

export const { store, useQuery, useMutation } = createStore(schema);

const persistence = new SyncEngine(store, new IndexDbConnector("my-app"));
const broadcast = new SyncEngine(store, new BroadcastConnector("my-app"));

persistence.onError((error) => console.error(error));
broadcast.onError((error) => console.error(error));
broadcast.connect();
persistence.connect();
```

- Name the connector databases and channels after the app, as above. Two apps on one origin with the same name share their state.
- Add `onError` before `connect()`, or an engine's errors reach nobody. Call `connect()` on each app-wide engine and never `dispose()`.
- To render only once the saved state is merged, export the persistence engine and await its `ready()` in the entry module before `createRoot(...).render(...)`. Catch its rejection and render anyway, so a broken database can't block the app; the error still reaches `onError`. Don't await a server engine there, or offline users see nothing.
- An engine that fails stays `disconnected` until you call `retry()`. The `goodstate-sync` skill shows when to retry and how to reconnect after the network returns. Read the `goodstate-server` skill for a backend, and add its `SseConnector` engine here beside the others.

## Wrong patterns

**Creating the store inside a component.**

```tsx
function App() {
	const { useQuery } = createStore(schema);
	return <TodoList useQuery={useQuery} />;
}
```

Every render creates a new, empty store, so the app shows no state and drops its edits. Call `createStore` once at module scope, as in Step 1.

**Connecting engines in render.**

```tsx
function App() {
	new SyncEngine(store, new IndexDbConnector("my-app")).connect();
	return <TodoList />;
}
```

Each render opens another connection, and none of them closes. Connect app-wide engines once at module scope, as in Step 1.

**Connecting engines in an effect.**

```tsx
useEffect(() => {
	new SyncEngine(store, new IndexDbConnector("my-app")).connect();
}, []);
```

StrictMode runs the effect twice on mount in development, so two engines connect right away, and every remount adds another. Connect engines once at module scope, as in Step 1.

**Wrapping the app in a provider.**

```tsx
<GoodstateProvider store={store}>
	<App />
</GoodstateProvider>
```

No provider exists, and none is needed: components import the hooks from the store module.

## Full API

Read `node_modules/@goodstate/react/README.md` and `node_modules/@goodstate/sync-engine/README.md`.
