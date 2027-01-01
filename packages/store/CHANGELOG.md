# @goodstate/store

## 16.0.0

### Major Changes

- bfc80b5: `Store.onChange` now passes the names of the changed roots instead of their encoded entries, and `Store.encode` takes the names of the roots to encode. Listeners that ignore their argument don't need to change.

  If a listener sends or saves the entries, as the `GET` route of a sync server does, get them from `encode`:

  ```ts
  // Before
  store.onChange((changes) => socket.send(JSON.stringify(changes)));

  // After
  store.onChange((roots) => socket.send(JSON.stringify(store.encode(roots).data)));
  ```

  TypeScript doesn't report a listener that spreads its argument or passes it to `JSON.stringify`, so look for those yourself. Messages and stored data keep their format.

### Patch Changes

- c81330e: `push`, `pop`, `shift`, `unshift`, `splice` and `reverse` on an array in a `mutate` recipe no longer make a draft of every item they shift. Removing or inserting a row near the start of a long list is faster: a one-row `splice` on 100,000 rows takes about half as long.
- 3eaa37a: The `goodstate` skill now points to `@goodstate/mcp-server` when the job is to give AI agents tools to read and edit a store over MCP.
- fceb0c2: Shortens API summaries in editor hovers so examples and usage constraints are easier to find.
- 3e9441d: The README now starts with installation steps and a usage example you can try in your project.
- bfc80b5: `Store.query` reads faster after a change, because the store no longer checks a change counter on every part of the state. Reading 1,000 rows after one of them changed takes about a fifth less time in our benchmark. `@goodstate/store` no longer depends on `@goodstate/cache`.

  A recipe that calls `store.mutate` on the same store and removes a row it also edited now triggers `onChange` twice instead of once. The state is the same.

- Updated dependencies [3eaa37a]
- Updated dependencies [3eaa37a]
- Updated dependencies [bfc80b5]
- Updated dependencies [bfc80b5]
- Updated dependencies [af521bb]
- Updated dependencies [fceb0c2]
- Updated dependencies [3e9441d]
  - @goodstate/guards@16.0.0
  - @goodstate/queue@16.0.0
  - @goodstate/entities@16.0.0
  - @goodstate/id@16.0.0
  - @goodstate/observable@16.0.0
  - @goodstate/schema@16.0.0
  - @goodstate/time@16.0.0

## 15.0.0

### Patch Changes

- Updated dependencies [bc77dd5]
  - @goodstate/entities@15.0.0
  - @goodstate/cache@15.0.0
  - @goodstate/guards@15.0.0
  - @goodstate/id@15.0.0
  - @goodstate/observable@15.0.0
  - @goodstate/schema@15.0.0
  - @goodstate/time@15.0.0

## 14.0.0

### Major Changes

- 609b395: Private class members are now JavaScript `#private` fields, so internal state is no longer reachable through bracket access such as `store["root"]`, and it no longer shows up in `Object.keys` or spreads of class instances.

  If you wrap Goodstate instances in a Proxy-based reactivity library such as Vue's `reactive` or MobX's `observable`, their methods now throw a `TypeError`. Opt them out of proxying instead, for example with Vue's `markRaw(store)`.

### Patch Changes

- a58ae84: Rewrite the doc comments of every public export, so editor hovers explain what it does, which errors it throws and its defaults, and show an example that starts with its import.
- Updated dependencies [a58ae84]
- Updated dependencies [609b395]
- Updated dependencies [a58ae84]
  - @goodstate/entities@14.0.0
  - @goodstate/cache@14.0.0
  - @goodstate/observable@14.0.0
  - @goodstate/schema@14.0.0
  - @goodstate/time@14.0.0
  - @goodstate/guards@14.0.0
  - @goodstate/id@14.0.0

## 13.2.0

### Minor Changes

- 0ad428f: Ship agent skills with the package, so coding agents learn to use Goodstate from the version you install. The Agent skills section of the [Goodstate README](https://github.com/pchalupa/goodstate#agent-skills) shows how to link them for your package manager and agent.

### Patch Changes

- Updated dependencies [0ad428f]
  - @goodstate/schema@13.2.0
  - @goodstate/cache@13.2.0
  - @goodstate/entities@13.2.0
  - @goodstate/guards@13.2.0
  - @goodstate/id@13.2.0
  - @goodstate/observable@13.2.0
  - @goodstate/time@13.2.0

## 13.1.0

### Patch Changes

- Updated dependencies [63db6d6]
  - @goodstate/guards@13.1.0
  - @goodstate/cache@13.1.0
  - @goodstate/entities@13.1.0
  - @goodstate/id@13.1.0
  - @goodstate/observable@13.1.0
  - @goodstate/schema@13.1.0
  - @goodstate/time@13.1.0

## 13.0.0

### Minor Changes

- 13c1741: Add a static `is` guard to every error class, so `BackupMalformedError.is(error)` narrows a caught value without `instanceof`.

### Patch Changes

- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
  - @goodstate/guards@13.0.0
  - @goodstate/entities@13.0.0
  - @goodstate/schema@13.0.0
  - @goodstate/time@13.0.0
  - @goodstate/cache@13.0.0
  - @goodstate/id@13.0.0
  - @goodstate/observable@13.0.0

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
  - @goodstate/cache@12.0.0
  - @goodstate/entities@12.0.0
  - @goodstate/guards@12.0.0
  - @goodstate/id@12.0.0
  - @goodstate/observable@12.0.0
  - @goodstate/time@12.0.0

## 11.1.1

### Patch Changes

- dae3bf2: Reading `RGA.current` right after assigning it no longer rebuilds the order from every position the list has recorded, so `Store.query` is faster after a `Store.mutate` that adds, removes or moves array items. The saving grows with the number of moves a list has seen. A list still rebuilds its order after a merge.
- Updated dependencies [dae3bf2]
  - @goodstate/entities@11.1.1
  - @goodstate/cache@11.1.1
  - @goodstate/guards@11.1.1
  - @goodstate/id@11.1.1
  - @goodstate/observable@11.1.1
  - @goodstate/schema@11.1.1
  - @goodstate/time@11.1.1

## 11.1.0

### Patch Changes

- Updated dependencies [096b8da]
- Updated dependencies [096b8da]
  - @goodstate/time@11.1.0
  - @goodstate/cache@11.1.0
  - @goodstate/entities@11.1.0
  - @goodstate/guards@11.1.0
  - @goodstate/id@11.1.0
  - @goodstate/observable@11.1.0
  - @goodstate/schema@11.1.0

## 11.0.1

### Patch Changes

- a230737: `Store.mutate` reads fields of a draft much faster when a recipe scans many objects, such as with `find` or `filter`, and `Store.query` builds snapshots faster. Reading a primitive field no longer copies the whole object into the draft.

  A draft object now keeps each field as it was when the recipe first read it, instead of keeping every field from its first read. You notice this only when the same data changes while a draft of it is open, in a nested `mutate` or through a draft kept from an earlier recipe: a field the draft never read now keeps that newer change instead of being written back over it. Such a draft object can then combine old values of fields it read with new values of fields it didn't.

- @goodstate/cache@11.0.1
  - @goodstate/entities@11.0.1
  - @goodstate/guards@11.0.1
  - @goodstate/id@11.0.1
  - @goodstate/observable@11.0.1
  - @goodstate/schema@11.0.1
  - @goodstate/time@11.0.1

## 11.0.0

### Major Changes

- e2e926b: `new Store(schema)` now throws `SchemaUnsupportedError` instead of a `TypeError` when the schema contains a type the store can't build entities for, so you can tell store errors apart from other failures. It extends the new `StoreError` base class, the parent of every `@goodstate/store` error.

  Import them from `@goodstate/store/errors/schema-unsupported-error` and `@goodstate/store/errors/store-error`. If you caught this case with `error instanceof TypeError`, check for `SchemaUnsupportedError` instead.

- e2e926b: Replaces `LWWMap` with `GMap`, a grow-only map that keeps the fields of both sides when it merges, so an older app version no longer drops fields inside objects that a newer version added. New root properties are still ignored by older versions.

  Import it from `@goodstate/entities/kinds/g-map` instead of `@goodstate/entities/kinds/lww-map`, and rename `LWWMap` to `GMap`. Merging two maps takes the union of their field names and merges fields with the same name. Fields can't be removed from a `GMap`. The store keeps fields your schema doesn't declare and merges them, but `query` results and `mutate` drafts show only the declared fields. Fields dropped from a schema stay in synced and persisted data, hidden. `encode()` and `onChange` payloads now carry undeclared fields. Persist one entry per root, because whole-snapshot persistence still loses new root properties across versions.

  Encoded maps now use the kind `"GMap"`. Persisted `LWWMap` data no longer loads: decoding it reports `EntityKindUnknownError` and the replica starts from defaults. App versions from before and after this release can't sync with each other, so upgrade every client.

### Patch Changes

- Updated dependencies [e2e926b]
- Updated dependencies [e2e926b]
  - @goodstate/time@11.0.0
  - @goodstate/entities@11.0.0
  - @goodstate/cache@11.0.0
  - @goodstate/guards@11.0.0
  - @goodstate/id@11.0.0
  - @goodstate/observable@11.0.0
  - @goodstate/schema@11.0.0

## 10.0.1

### Patch Changes

- b41b202: `Store.mutate` no longer assigns a list's rows when a recipe rewrites the list without adding, removing or moving rows, such as with `map`, which skips the list's reorder work.
- 1d49076: `Store.mutate` hands out rows of a draft list faster when a recipe reads many of them, such as with `map`.
- @goodstate/cache@10.0.1
  - @goodstate/entities@10.0.1
  - @goodstate/guards@10.0.1
  - @goodstate/id@10.0.1
  - @goodstate/observable@10.0.1
  - @goodstate/schema@10.0.1
  - @goodstate/time@10.0.1

## 10.0.0

### Major Changes

- ace5eea: `Store.merge(entries)` merges a batch of encoded entries keyed by root property in one change, replacing `merge(name, value)`, so one batch notifies `onChange` listeners once.

  `merge` decodes every entry before it applies any. When one entry can't be decoded, it throws and leaves the store unchanged. Names the schema doesn't declare are ignored without being decoded, and an entry whose kind or key doesn't match its property is still ignored.

  Wrap a single entry in an object:

  ```ts
  // Before
  store.merge(name, value);

  // After
  store.merge({ [name]: value });
  ```

  Pass a whole `encode().data` or `onChange` batch as it is, instead of looping over its entries:

  ```ts
  replica.merge(source.encode().data);
  ```

### Patch Changes

- @goodstate/cache@10.0.0
  - @goodstate/entities@10.0.0
  - @goodstate/guards@10.0.0
  - @goodstate/id@10.0.0
  - @goodstate/observable@10.0.0
  - @goodstate/schema@10.0.0
  - @goodstate/time@10.0.0

## 9.0.0

### Minor Changes

- 3538fa4: `RGA` row order now converges when replicas merge, and `RGA` can insert a row at a position and move a row.

  New on every entity: `derive(transform)` returns the entity with each child replaced by `transform`'s result, leaving out children it returns `undefined` for. A replacement keeps the child's key. `RGA` keeps its tombstones and positions, doesn't tombstone the children it leaves out and leaves out replacements with a different key, `LWWMap` returns a new map of the kept fields, and `LWWRegister` returns itself. A custom `Entity` subclass must implement it. Assigning `current` makes the list hold exactly the given rows in the given order while moving as few as possible.

  Removed from `RGA`: `push`, `remove`, `keys()`, the `tombstones` getter and the constructor's `tombstones` argument. Add, remove, insert and reorder rows by assigning `current`. Removed keys are listed in `encode().metadata.tombstones`.

  The encoded form of `RGA` changes. `metadata.tombstones` is now a sorted array of removed row keys, and the new `metadata.positions` records every place a row has been put, as `{ key, after? }` under the position's timestamp. Decoding the earlier form throws `EncodedEntityMalformedError`, and there is no migration. Re-encode stored data from a replica that already runs this version, or discard and resync it.

  Assigning `current` no longer notifies when nothing changes. `RGA.current` returns a frozen array and `LWWMap.current` a frozen object, so mutating them in place throws a `TypeError`. Return a new array or object from `set`, such as `list.set((rows) => [...rows].reverse())`. `LWWMap` copies the fields it's created from and assigning `current` replaces the fields object, so an object read from `current` earlier no longer reflects later assignments.

  Merging an `RGA` notifies whenever it learns a new position, even when the visible order stays the same, so a snapshot saved on change keeps every move.

  A persistence engine that holds data encoded before this change fails on load with `EncodedEntityMalformedError` until that data is cleared.

  Merging and encoding a list cost more than before, because every position is kept and compared. An encoded snapshot of the store in the store memory test grew from 395,969 to 590,905 bytes, about 49% larger.

  In `@goodstate/store`, reordering or inserting into a list inside a draft now changes the stored order. Before, a reorder was ignored and inserted items were appended. A row that an inner mutation removed and the draft re-created now lands at its position in the outer draft instead of at the end.

### Patch Changes

- Updated dependencies [3538fa4]
- Updated dependencies [3538fa4]
- Updated dependencies [3538fa4]
- Updated dependencies [3538fa4]
- Updated dependencies [3538fa4]
  - @goodstate/entities@9.0.0
  - @goodstate/time@9.0.0
  - @goodstate/cache@9.0.0
  - @goodstate/guards@9.0.0
  - @goodstate/id@9.0.0
  - @goodstate/observable@9.0.0
  - @goodstate/schema@9.0.0

## 8.0.0

### Patch Changes

- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
  - @goodstate/observable@8.0.0
  - @goodstate/entities@8.0.0
  - @goodstate/cache@8.0.0
  - @goodstate/guards@8.0.0
  - @goodstate/id@8.0.0
  - @goodstate/schema@8.0.0
  - @goodstate/time@8.0.0

## 7.0.3

### Patch Changes

- @goodstate/cache@7.0.3
  - @goodstate/entities@7.0.3
  - @goodstate/guards@7.0.3
  - @goodstate/id@7.0.3
  - @goodstate/observable@7.0.3
  - @goodstate/schema@7.0.3
  - @goodstate/time@7.0.3

## 7.0.2

### Patch Changes

- 089a06c: Releases are now built and published by GitHub Actions with a provenance attestation, so npm shows which commit and workflow a version came from. Nothing in the API changed.
- Updated dependencies [089a06c]
  - @goodstate/cache@7.0.2
  - @goodstate/entities@7.0.2
  - @goodstate/guards@7.0.2
  - @goodstate/id@7.0.2
  - @goodstate/observable@7.0.2
  - @goodstate/schema@7.0.2
  - @goodstate/time@7.0.2

## 7.0.1

### Patch Changes

- 60eb15a: All `@goodstate/*` packages now share one version number and are released together. Install the same version of every `@goodstate/*` package you use. Nothing in the API changed.
- Updated dependencies [60eb15a]
  - @goodstate/cache@7.0.1
  - @goodstate/entities@7.0.1
  - @goodstate/guards@7.0.1
  - @goodstate/id@7.0.1
  - @goodstate/observable@7.0.1
  - @goodstate/schema@7.0.1
  - @goodstate/time@7.0.1

## 6.0.0

### Major Changes

- a91d14d: The package scope is now `@goodstate`. Replace `@nn/` with `@goodstate/` in your dependencies and imports. Nothing else in the API changed.

### Patch Changes

- Updated dependencies [a91d14d]
  - @goodstate/cache@2.0.0
  - @goodstate/entities@6.0.0
  - @goodstate/observable@4.0.0
  - @goodstate/schema@3.0.0
  - @goodstate/time@2.0.0
  - @goodstate/guards@0.5.0
  - @goodstate/id@0.3.0

## 5.0.1

### Patch Changes

- 2f48d17: `Store.merge` no longer throws when an entry comes from a replica whose schema changed a value between an object, an array and a single value. Such a value keeps its local value, array items that changed this way are skipped, and the other fields of the entry still merge. Fields the local schema doesn't declare are now dropped from merged entries instead of being stored.
- Updated dependencies [2f48d17]
- Updated dependencies [2f48d17]
  - @nn/entities@5.0.0

## 5.0.0

### Major Changes

- 79bcd03: Read a store with `store.query(selector)` and write it with `store.mutate(recipe)`. `query` runs the selector once against the current state and returns its result, so you can read just the part you need.

  `store.read()` and `store.update()` are removed. Replace `read()` with `query`, passing a selector or `(state) => state` for the whole state, and rename `update` to `mutate`. The recipe works as before.

  ```ts
  // Before
  store.update((draft) => {
  	draft.language = "cs";
  });
  store.read().language;

  // After
  store.mutate((draft) => {
  	draft.language = "cs";
  });
  store.query((state) => state.language);
  ```

## 4.0.1

### Patch Changes

- Updated dependencies [91a6bc5]
- Updated dependencies [91a6bc5]
  - @nn/cache@1.0.0
  - @nn/time@1.1.1
  - @nn/entities@4.2.1

## 4.0.0

### Major Changes

- ac071bc: Make `Store.update` much faster on large stores. The draft a recipe receives is now built only as far as the recipe reads it, and applying it skips every part the recipe did not write. At 10,000 rows, changing one field of one row drops from about 2.9 ms to about 10 µs, and rebuilding a collection with `map` while keeping its rows gets about 40% faster.

  Drafts are now proxies rather than plain copies, which changes a few things a recipe can observe:

  - `structuredClone` of a draft object throws a `DataCloneError`. Copy it instead, along with each nested object and array, for example `{ ...draft.tickets[0], assignee: { ...draft.tickets[0].assignee } }`.
  - `console.log` of a draft object the recipe hasn't read yet prints `Proxy` instead of its data, and a logged draft collection shows internal entities for rows the recipe hasn't read.
  - Spreading or serializing every row of a large collection inside a recipe, for example `draft.tickets.map((ticket) => ({ ...ticket }))`, is about twice as slow as before.
  - A draft kept after its update has finished shows the store's later state for any part the recipe never read.
  - An `update` called inside another recipe keeps its writes, unless the outer recipe already read the containing object before the inner update ran and then changed something inside it. Before, the outer update always overwrote them.

### Patch Changes

- ac071bc: Make `Store.update` faster on large collections. Matching a recipe's rows to the stored list allocates less and skips the removal check when no row was removed, which cuts nearly a fifth from an update at 10,000 rows.
- Updated dependencies [ac071bc]
  - @nn/entities@4.2.0

## 3.1.3

### Patch Changes

- 2dac556: Make `Store.update` faster on large collections. Matching a recipe's rows to the stored list allocates less and skips the removal check when no row was removed, which cuts nearly a fifth from an update at 10,000 rows.
- Updated dependencies [2dac556]
  - @nn/entities@4.1.0

## 3.1.2

### Patch Changes

- be7c2b2: Keep rows that a remote replica removed removed when its list merges into the store. Before, completing the merged list against the schema dropped the remote removals, so a row deleted in one tab stayed in the others.
- Updated dependencies [be7c2b2]
  - @nn/entities@4.0.0

## 3.1.1

### Patch Changes

- b81486e: Fill fields missing from merged data with their zero values. Data saved before a field was added to the schema no longer reads back as `undefined` for that field.

## 3.1.0

### Minor Changes

- 23da839: Ship compiled ES modules with type declarations and source maps from `dist`, so the package works without compiling TypeScript from `node_modules`.

  Import paths stay the same.

### Patch Changes

- 23da839: Depend on other `@nn/*` packages through caret ranges instead of exact versions, so compatible releases share one installed copy instead of duplicating it.
- 63c2cc2: Document how to merge replicas with `encode` and `merge`, and how arrays and conflicting writes resolve, in the package README.
- Updated dependencies [23da839]
- Updated dependencies [23da839]
  - @nn/entities@3.1.0
  - @nn/guards@0.4.0
  - @nn/id@0.2.0
  - @nn/observable@3.1.0
  - @nn/schema@2.1.0
  - @nn/time@1.1.0

## 3.0.1

### Patch Changes

- 8abc710: Point `homepage` and `repository` to each package's own directory, so npm links open the right README and source.
- 8abc710: Document installation, requirements, and usage in the package README.
- Updated dependencies [8abc710]
- Updated dependencies [8abc710]
  - @nn/entities@3.0.1
  - @nn/guards@0.3.1
  - @nn/id@0.1.1
  - @nn/observable@3.0.2
  - @nn/schema@2.0.1
  - @nn/time@1.0.1

## 3.0.0

### Major Changes

- 5d1e50e: `Store` now has a single listener method, `onChange`, and no longer exposes its `State` or any `Entity`.

  - Read and write on the store directly: `store.state.read()` becomes `store.read()`, and `store.state.update(fn)` becomes `store.update(fn)`.
  - Listen with `store.onChange(listener)`, which returns its unsubscribe function. It replaces `store.updates.subscribe` and `store.changes.subscribe`. The listener receives the changed top-level fields, keyed by name and encoded the first time it reads them, and can ignore them.
  - `store.merge(name, value)` takes encoded data, the shape `store.encode().data[name]` returns, and throws when it can't be decoded.

  `createStore` from `@nn/react` returns this `Store`, and `useRead` and `useUpdate` are unchanged.

### Patch Changes

- Updated dependencies [5d1e50e]
  - @nn/observable@3.0.1

## 2.1.0

### Minor Changes

- a36eeaf: `State` can encode its whole tree with `state.encode()`. The result is a snapshot keyed by top-level field, so tooling like devtools can read the state without holding live entities.

### Patch Changes

- Updated dependencies [dbd5b8a]
- Updated dependencies [dbd5b8a]
- Updated dependencies [dbd5b8a]
  - @nn/guards@0.3.0

## 2.0.0

### Major Changes

- b04e31b: Creates a `Store` synchronously from a schema and leaves persistence to separate sync engines.

  `Store.fromSchema()` is removed, and the constructor takes only the schema. `Store` no longer accepts a repository or a remote, so it no longer restores or persists anything by itself. Persist a store by attaching `RepositorySync` from the new `@nn/repository-sync` package.

  ```ts
  // Before
  const store = await Store.fromSchema({ schema, repository });

  // After
  import { RepositorySync } from "@nn/repository-sync";

  const store = new Store(schema);
  const sync = RepositorySync.attach(store, repository);
  ```

  The store is usable at once with the schema defaults, and stored values merge in when the bootstrap finishes.

  `Store` also exposes the `schema` it was built from and two channels. `store.updates` notifies its observers after every commit, and `store.changes` passes them the set of changed entities first. `store.subscribe(listener)` is replaced by `store.updates.subscribe(listener)`.

### Patch Changes

- Updated dependencies [b04e31b]
  - @nn/observable@2.0.0

## 1.1.0

### Minor Changes

- a33a459: Adds an `enumeration()` schema for a field that holds one of a fixed set of strings.

  ```ts
  import { enumeration, object } from "@nn/schema";

  const ticket = object({
  	status: enumeration("todo", "in-progress", "done"),
  });
  ```

  `InferStateType` types the field as `"todo" | "in-progress" | "done"`, so reads return the union and updates only accept those values. It needs at least one literal. `EnumerationSchema` is exported from `@nn/schema/EnumerationSchema` with a static `is` guard and exposes the list as `literals`.

  The store supports the new schema and fills in the first literal when a field has none.

### Patch Changes

- Updated dependencies [a33a459]
  - @nn/schema@1.1.0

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

- 8fcddf4: Builds a store's entities from the whole schema tree. An object becomes an `LWWMap` of field entities, an array becomes an `RGA` wherever it is declared, and a string, number or boolean becomes an `LWWRegister`. Any of them can be a top-level field.

  ```ts
  const store = await createStore({
  	schema: object({
  		board: object({
  			title: string(),
  			tickets: array(object({ title: string(), tags: array(string()) })),
  		}),
  	}),
  });

  store.state.update((draft) => {
  	draft.board.tickets[0].tags.push("urgent");
  });
  ```

  Each array item gets its own entity, so two replicas that edit different items of the same array keep both edits instead of one array value winning. Object rows are matched to their entities by identity. Scalar items are matched by position, so inserting at the front of a scalar array rewrites each item's value instead of inserting one.

- 8fcddf4: Persists each top-level field as one encoded entity under the field's name, using `Codec` from `@nn/entities`. The stored format changed and existing data is not migrated.

  On startup, `Store.fromSchema` reads every field with `repository.get(name)`, decodes it and merges it into state. A missing entry is skipped. An entry whose key does not match the field is ignored. An entry that is not a valid encoded entity, or has an unknown kind, throws. Stored entries are not checked against the schema. A restored field that changes state is written back once.

  After each change, the changed fields are written again. A failed write is logged with `console.error` and not retried; the `error` event is gone. Writes run independently, without ordering guarantees between updates.

- 8fcddf4: Derive store data types from the schema instead of accepting a separate data type parameter. `Store`, `State`, and the React `use` hook retain the concrete schema type throughout inference.

  Replace explicit `Store<Data>` annotations with `Store<typeof schema>`. `State` no longer accepts a second data type parameter. Replace explicit `use<Data>(store)` calls with `use<typeof schema>(store)`, or omit the type argument and let it infer from the store.

- 8fcddf4: Replaces `store.events` with `store.subscribe`. Listeners are called with no arguments after each state change, and `subscribe` returns the function that removes the listener.

  ```ts
  store.events.on("update", () => {}); // before
  store.subscribe(() => {}); // after
  ```

  `Store` always owns `state.delegate`, so persisting the changed fields starts before any listener runs.

- 06e1f11: Adds a store

### Minor Changes

- 8fcddf4: Adds `State`, which holds the store's entities and reports changes to a single `StateDelegate`. `stateDidChange(state, changed)` receives the changed top-level entities as a `ReadonlySet<Entity>`; each entity's `key` is its field name.

  ```ts
  state.delegate = {
  	stateDidChange: (state, changed) => {
  		for (const entity of changed) persist(entity.key, entity);
  	},
  };
  ```

  `State` takes only the schema. `update` and `merge(name, entity)` each publish a single notification, however many fields change. `merge` ignores an unknown field name and an entity whose key does not match the field.

  `update` does not validate the draft. A list or object field set to a value of the wrong type is left unchanged, scalar fields take whatever value is assigned, and new rows fill missing fields with their schema defaults. An error thrown while the draft is applied keeps the edits already applied and still publishes them.

### Patch Changes

- 8fcddf4: Add `Time.epoch()` to create timestamps for untouched defaults, with the same serialized value across replicas.

  Epoch timestamps use the nil UUID (`00000000-0000-0000-0000-000000000000`) as their replica ID.

  Schema-derived register defaults use epoch so persisted writes take precedence. Ordinary `new LWWRegister(value, key)` construction still timestamps a first write with `Time.now()`, and restored values keep their saved timestamps.

- 8fcddf4: Declares the package as an ES module with `"type": "module"`, so Node loads its source as ESM instead of guessing the format.
- 8fcddf4: Freezes the data `state.read()` returns, so outside code cannot mutate it. Make edits through `state.update()`, which still hands you a mutable draft.

  Snapshots are cached per entity. An update rebuilds only the objects and arrays along the changed branch; unrelated rows and objects keep their references between reads. Writing a value equal to the current one changes nothing and does not notify.

- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [431ad32]
- Updated dependencies [431ad32]
- Updated dependencies [8fcddf4]
- Updated dependencies [ccda516]
- Updated dependencies [8fcddf4]
- Updated dependencies [431ad32]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [ed3de4a]
- Updated dependencies [ccda516]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [06e1f11]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
  - @nn/time@1.0.0
  - @nn/entities@1.0.0
  - @nn/observable@1.0.0
  - @nn/repository@1.0.0
  - @nn/schema@1.0.0
  - @nn/guards@0.1.0
  - @nn/id@0.1.0
