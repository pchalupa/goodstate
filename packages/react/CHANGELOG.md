# @goodstate/react

## 16.0.0

### Patch Changes

- fceb0c2: Shortens API summaries in editor hovers so examples and usage constraints are easier to find.
- 3e9441d: The README now starts with installation steps and a usage example you can try in your project.
- Updated dependencies [3eaa37a]
- Updated dependencies [3eaa37a]
- Updated dependencies [fceb0c2]
- Updated dependencies [3e9441d]
  - @goodstate/guards@16.0.0

## 15.0.0

### Major Changes

- bc2de7e: Create the store with `new Store(schema)` and pass it to `useQuery`, which is now exported from `@goodstate/react`. `createStore`, `ReactStore` and `useMutation` are removed, so there is one way to create a store and one way to write to it.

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

  Selectors return the same results and components re-render exactly as often.

  A component can now take its store as a prop. Type the prop as `Store<typeof schema>`, or as the new `Queryable<State>` when the component needs only part of the state.

### Patch Changes

- @goodstate/guards@15.0.0

## 14.0.0

### Patch Changes

- a58ae84: `useQuery` now re-renders when the selected object drops a key whose value was `undefined` and gains another, such as `{ assignee: undefined, title }` turning into `{ title, due }`. Before, it treated the two results as equal and kept returning the old one.
- a58ae84: Rewrite the doc comments of every public export, so editor hovers explain what it does, which errors it throws and its defaults, and show an example that starts with its import.
- Updated dependencies [609b395]
- Updated dependencies [a58ae84]
  - @goodstate/schema@14.0.0
  - @goodstate/store@14.0.0
  - @goodstate/guards@14.0.0

## 13.2.0

### Minor Changes

- 0ad428f: Ship agent skills with the package, so coding agents learn to use Goodstate from the version you install. The Agent skills section of the [Goodstate README](https://github.com/pchalupa/goodstate#agent-skills) shows how to link them for your package manager and agent.

### Patch Changes

- Updated dependencies [0ad428f]
  - @goodstate/store@13.2.0
  - @goodstate/schema@13.2.0
  - @goodstate/guards@13.2.0

## 13.1.0

### Patch Changes

- Updated dependencies [63db6d6]
  - @goodstate/guards@13.1.0
  - @goodstate/schema@13.1.0
  - @goodstate/store@13.1.0

## 13.0.0

### Patch Changes

- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
  - @goodstate/guards@13.0.0
  - @goodstate/schema@13.0.0
  - @goodstate/store@13.0.0

## 12.0.0

### Major Changes

- b85b326: Describe a store's root with `new Schema({...})` instead of `object({...})`. Each property of a `Schema` is a root the store persists and syncs on its own, and the types no longer let you nest a root or give it a title.

  `new Store()` and `createStore()` accept only a `Schema` now, and the schema classes are renamed: the base class `Schema` becomes `Shape`, and its subclasses become `StringShape`, `NumberShape`, `BooleanShape`, `EnumerationShape`, `ObjectShape` and `ArrayShape`, imported from `@goodstate/schema/*-shape`. `Shape` no longer takes a type parameter, and `InferStateType` is renamed to `Infer`, which gives the data type a schema or shape describes. To migrate, replace the root `object()` and rename the types you import:

  ```ts
  // Before
  import { array, object, type Schema, string } from "@goodstate/schema";

  const schema = object({ todos: array(object({ title: string() })) });
  const field: Schema = string();

  // After
  import { array, object, Schema, type Shape, string } from "@goodstate/schema";

  const schema = new Schema({ todos: array(object({ title: string() })) });
  const field: Shape = string();
  ```

### Patch Changes

- b85b326: Every package now declares `"sideEffects": false`, so bundlers such as webpack can drop the modules you don't import.
- Updated dependencies [b85b326]
- Updated dependencies [b85b326]
- Updated dependencies [b85b326]
- Updated dependencies [b85b326]
  - @goodstate/schema@12.0.0
  - @goodstate/guards@12.0.0
  - @goodstate/store@12.0.0

## 11.1.1

### Patch Changes

- Updated dependencies [dae3bf2]
  - @goodstate/store@11.1.1
  - @goodstate/guards@11.1.1
  - @goodstate/schema@11.1.1

## 11.1.0

### Patch Changes

- @goodstate/guards@11.1.0
  - @goodstate/schema@11.1.0
  - @goodstate/store@11.1.0

## 11.0.1

### Patch Changes

- Updated dependencies [a230737]
  - @goodstate/store@11.0.1
  - @goodstate/guards@11.0.1
  - @goodstate/schema@11.0.1

## 11.0.0

### Patch Changes

- Updated dependencies [e2e926b]
- Updated dependencies [e2e926b]
  - @goodstate/store@11.0.0
  - @goodstate/guards@11.0.0
  - @goodstate/schema@11.0.0

## 10.0.1

### Patch Changes

- Updated dependencies [b41b202]
- Updated dependencies [1d49076]
  - @goodstate/store@10.0.1
  - @goodstate/guards@10.0.1
  - @goodstate/schema@10.0.1

## 10.0.0

### Patch Changes

- Updated dependencies [ace5eea]
  - @goodstate/store@10.0.0
  - @goodstate/guards@10.0.0
  - @goodstate/schema@10.0.0

## 9.0.0

### Patch Changes

- Updated dependencies [3538fa4]
  - @goodstate/store@9.0.0
  - @goodstate/guards@9.0.0
  - @goodstate/schema@9.0.0

## 8.0.0

### Patch Changes

- @goodstate/store@8.0.0
  - @goodstate/guards@8.0.0
  - @goodstate/schema@8.0.0

## 7.0.3

### Patch Changes

- @goodstate/guards@7.0.3
  - @goodstate/schema@7.0.3
  - @goodstate/store@7.0.3

## 7.0.2

### Patch Changes

- 089a06c: Releases are now built and published by GitHub Actions with a provenance attestation, so npm shows which commit and workflow a version came from. Nothing in the API changed.
- Updated dependencies [089a06c]
  - @goodstate/guards@7.0.2
  - @goodstate/schema@7.0.2
  - @goodstate/store@7.0.2

## 7.0.1

### Patch Changes

- 60eb15a: All `@goodstate/*` packages now share one version number and are released together. Install the same version of every `@goodstate/*` package you use. Nothing in the API changed.
- Updated dependencies [60eb15a]
  - @goodstate/guards@7.0.1
  - @goodstate/schema@7.0.1
  - @goodstate/store@7.0.1

## 5.0.0

### Major Changes

- a91d14d: The package scope is now `@goodstate`. Replace `@nn/` with `@goodstate/` in your dependencies and imports. Nothing else in the API changed.

### Patch Changes

- Updated dependencies [a91d14d]
  - @goodstate/schema@3.0.0
  - @goodstate/store@6.0.0
  - @goodstate/guards@0.5.0

## 4.0.0

### Major Changes

- 79bcd03: Rename `useRead` to `useQuery` and `useUpdate` to `useMutation`, matching the store's new `query` and `mutate`. `createStore` now returns `{ store, useQuery, useMutation }`.

  Both hooks take and return the same things as before, and components re-render exactly as often. Rename the hooks where you destructure and call them:

  ```tsx
  // Before
  const { store, useRead, useUpdate } = createStore(schema);
  const language = useRead((data) => data.language);
  const update = useUpdate();

  // After
  const { store, useQuery, useMutation } = createStore(schema);
  const language = useQuery((data) => data.language);
  const mutate = useMutation();
  ```

### Patch Changes

- Updated dependencies [79bcd03]
  - @nn/store@5.0.0

## 3.1.1

### Patch Changes

- Updated dependencies [ac071bc]
- Updated dependencies [ac071bc]
  - @nn/store@4.0.0

## 3.1.0

### Minor Changes

- 23da839: Ship compiled ES modules with type declarations and source maps from `dist`, so the package works without compiling TypeScript from `node_modules`.

  Import paths stay the same.

### Patch Changes

- 23da839: Depend on other `@nn/*` packages through caret ranges instead of exact versions, so compatible releases share one installed copy instead of duplicating it.
- 23da839: Accept any React 19 release as a peer instead of only 19.3.1, and install `@nn/schema` as a dependency, since the exported types refer to it.
- Updated dependencies [23da839]
- Updated dependencies [23da839]
- Updated dependencies [63c2cc2]
  - @nn/guards@0.4.0
  - @nn/schema@2.1.0
  - @nn/store@3.1.0

## 3.0.1

### Patch Changes

- 8abc710: Point `homepage` and `repository` to each package's own directory, so npm links open the right README and source.
- 8abc710: Document installation, requirements, and usage in the package README.
- Updated dependencies [8abc710]
- Updated dependencies [8abc710]
  - @nn/guards@0.3.1
  - @nn/store@3.0.1

## 3.0.0

### Major Changes

- 5d1e50e: Return `store`, `useRead`, and `useUpdate` directly from `createStore(schema)`, so hooks no longer need a separate setup call.

  The `use(store)` export is removed. Destructure the store and hooks from `createStore` instead. The hooks behave as before, and `store` remains available for sync engines and direct reads and writes.

  Before:

  ```ts
  import { createStore, use } from "@nn/react";

  const store = createStore(schema);
  const { useRead, useUpdate } = use(store);
  ```

  After:

  ```ts
  import { createStore } from "@nn/react";

  const { store, useRead, useUpdate } = createStore(schema);
  ```

- 5d1e50e: `Store` now has a single listener method, `onChange`, and no longer exposes its `State` or any `Entity`.

  - Read and write on the store directly: `store.state.read()` becomes `store.read()`, and `store.state.update(fn)` becomes `store.update(fn)`.
  - Listen with `store.onChange(listener)`, which returns its unsubscribe function. It replaces `store.updates.subscribe` and `store.changes.subscribe`. The listener receives the changed top-level fields, keyed by name and encoded the first time it reads them, and can ignore them.
  - `store.merge(name, value)` takes encoded data, the shape `store.encode().data[name]` returns, and throws when it can't be decoded.

  `createStore` from `@nn/react` returns this `Store`, and `useRead` and `useUpdate` are unchanged.

### Patch Changes

- Updated dependencies [5d1e50e]
  - @nn/store@3.0.0

## 2.0.0

### Major Changes

- b04e31b: Makes `createStore(schema)` return a store synchronously and `use()` take that store directly, so components read and write without a Suspense boundary.

  `createStore()` now takes only the schema and returns the `Store` at once. It no longer accepts a repository or a remote, and `use()` no longer accepts a promise of a store. You don't need to install `@nn/store` yourself. Attach persistence with `RepositorySync.attach(store, repository)` from `@nn/repository-sync`. Components render at once with the schema defaults and rerender when restored data is merged in.

  ```ts
  // Before
  import { createStore, use } from "@nn/react";

  const { useRead, useUpdate } = use(createStore({ schema, repository }));

  // After
  import { createStore, use } from "@nn/react";
  import { RepositorySync } from "@nn/repository-sync";

  const store = createStore(schema);
  const sync = RepositorySync.attach(store, repository);
  const { useRead, useUpdate } = use(store);
  ```

  Keep `sync` if you want to call `sync.detach()` later.

### Patch Changes

- Updated dependencies [b04e31b]
  - @nn/store@2.0.0

## 1.0.0

### Major Changes

- ccda516: Builds the store from a JSON Schema instead of a map of entity factories.

  `@nn/schema` exports schema builders that mirror JSON Schema types: `string()`, `number()`, `boolean()`, `object()` and `array()`. Each one returns a `Schema` you can annotate with `.entitle()` and `.describe()`, and `InferStateType<S>` gives you the TypeScript type a schema describes.

  `Store.fromSchema()` takes an object schema, and `createStore` in `@nn/react` is the same function:

  ```ts
  // Before
  const store = await createStore({ schema: { todos: (data) => new Collection(data) } });

  // After
  import { array, object, string } from "@nn/schema";

  const store = await createStore({
  	schema: object({ todos: array(object({ id: string(), title: string() })) }),
  });
  ```

- 8fcddf4: `use(store)` returns two hooks, `useRead` for reads and `useUpdate` for writes, instead of handing components the live entity.

  A component used to receive the entity itself, read it through `.current`, and write to the same object it rendered. Reads and writes now have separate hooks. `useRead(selector)` returns frozen plain data. `useUpdate()` returns a stable updater and never subscribes, so a component that only writes does not re-render when the state changes.

  ```tsx
  const { useRead, useUpdate } = use(store);

  const tickets = useRead((data) => data.tickets.filter((ticket) => ticket.status === status));
  const update = useUpdate();

  update((draft) => {
  	draft.tickets.push({ id, title, status });
  });
  ```

  A register works the same way, and its value is the value itself:

  ```tsx
  const language = useRead((data) => data.language);
  const update = useUpdate();

  language; // "cs"
  update((draft) => {
  	draft.language = "en";
  });
  ```

  Two fixes come with it. The selector is read fresh on every render, so a selector that closes over a prop no longer keeps filtering by the value it had at mount. And `getServerSnapshot` is passed, so rendering on the server no longer throws.

- 8fcddf4: Replaces snapshot selectors with `store.state`, a schema-shaped root you read as plain data and update through a draft.

  ```ts
  store.state.read().language; // "cs"

  store.state.update((draft) => {
  	draft.language = "en";
  	draft.tickets.push({ id, title, status });
  });
  ```

  `read()` returns the whole state typed as `InferStateType<typeof schema>`. `update(recipe)` hands the recipe a mutable copy of the root and reconciles it into the store's entities when the recipe returns. `Store.getSnapshotOf`, `Store.events` and the React `Selector` type are removed.

  Every field starts at a default: strings `""`, numbers `0`, booleans `false`, arrays `[]`, and objects with each of their fields defaulted.

  Row identity is internal; rows have no public `key`. Declare your own identifier for lookups and React list keys. Editing a row of the draft keeps its identity, and pushing a new object creates a new row. A new row always lands at the end of its list, wherever it was inserted in the draft, and reordering existing rows has no effect.

- 8fcddf4: Derive store data types from the schema instead of accepting a separate data type parameter. `Store`, `State`, and the React `use` hook retain the concrete schema type throughout inference.

  Replace explicit `Store<Data>` annotations with `Store<typeof schema>`. `State` no longer accepts a second data type parameter. Replace explicit `use<Data>(store)` calls with `use<typeof schema>(store)`, or omit the type argument and let it infer from the store.

- 06e1f11: Adds a store

### Patch Changes

- 88b75a8: Updates React to 19.3.0.
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [ccda516]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [06e1f11]
  - @nn/store@1.0.0
  - @nn/guards@0.1.0
