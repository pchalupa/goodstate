# @goodstate/entities

## 16.0.0

### Major Changes

- bfc80b5: Entities now report only their own change, and `Entity.revision` is gone. `EntityDelegate.entityDidChange(entity)` no longer gets a `child` argument, and `GMap` and `RGA` no longer pass on their children's changes or set their children's `delegate`.

  A delegate on a map or a list used to hear every change below it. It now hears only the map or list itself changing, such as a list gaining a row. To hear a field or a row change, assign a delegate to that entity. If you compared `entity.revision` to see whether an entity changed, count the calls in your own delegate instead. Apps that only use `Store` don't need to change anything.

### Patch Changes

- fceb0c2: Shortens API summaries in editor hovers so examples and usage constraints are easier to find.
- 3e9441d: The README now starts with installation steps and a usage example you can try in your project.
- Updated dependencies [3eaa37a]
- Updated dependencies [3eaa37a]
- Updated dependencies [bfc80b5]
- Updated dependencies [fceb0c2]
- Updated dependencies [3e9441d]
  - @goodstate/guards@16.0.0
  - @goodstate/cache@16.0.0
  - @goodstate/id@16.0.0
  - @goodstate/observable@16.0.0
  - @goodstate/time@16.0.0

## 15.0.0

### Minor Changes

- bc77dd5: `LWWRegister`, `GMap` and `RGA` type `kind` and the encoded `metadata.kind` as a literal instead of `string`, so `new LWWRegister("en").encode().metadata.kind` has the type `"LWWRegister"`. Checking `kind` now narrows a union of these classes. If you extend one of them and override `kind` or `encode()`, type the kind as that literal too, because `string` no longer compiles there.

  `Entity` accepts the kind as an optional second type argument. In a class that extends `Entity<number, "Counter">`, TypeScript checks that you pass `"Counter"` to `super` and encode it as `metadata.kind`. Without the argument the kind stays `string`, so a class that extends `Entity<number>` compiles as before.

### Patch Changes

- @goodstate/cache@15.0.0
  - @goodstate/guards@15.0.0
  - @goodstate/id@15.0.0
  - @goodstate/observable@15.0.0
  - @goodstate/time@15.0.0

## 14.0.0

### Major Changes

- 609b395: Private class members are now JavaScript `#private` fields, so internal state is no longer reachable through bracket access such as `store["root"]`, and it no longer shows up in `Object.keys` or spreads of class instances.

  If you wrap Goodstate instances in a Proxy-based reactivity library such as Vue's `reactive` or MobX's `observable`, their methods now throw a `TypeError`. Opt them out of proxying instead, for example with Vue's `markRaw(store)`.

### Patch Changes

- a58ae84: `RGA.decode` now throws `EncodedEntityMalformedError` when two items in the list share a key but not a kind. Before, it threw a `TypeError` or kept whichever item came first. `RGA.merge` no longer throws when the other list has an item of another kind under one of this list's keys. It keeps this list's item, as `GMap.merge` does with fields.
- a58ae84: Rewrite the doc comments of every public export, so editor hovers explain what it does, which errors it throws and its defaults, and show an example that starts with its import.
- Updated dependencies [609b395]
- Updated dependencies [a58ae84]
  - @goodstate/cache@14.0.0
  - @goodstate/observable@14.0.0
  - @goodstate/time@14.0.0
  - @goodstate/guards@14.0.0
  - @goodstate/id@14.0.0

## 13.2.0

### Patch Changes

- @goodstate/cache@13.2.0
  - @goodstate/guards@13.2.0
  - @goodstate/id@13.2.0
  - @goodstate/observable@13.2.0
  - @goodstate/time@13.2.0

## 13.1.0

### Patch Changes

- Updated dependencies [63db6d6]
  - @goodstate/guards@13.1.0
  - @goodstate/cache@13.1.0
  - @goodstate/id@13.1.0
  - @goodstate/observable@13.1.0
  - @goodstate/time@13.1.0

## 13.0.0

### Minor Changes

- 13c1741: Add a static `is` guard to every error class, so `BackupMalformedError.is(error)` narrows a caught value without `instanceof`.

### Patch Changes

- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
  - @goodstate/guards@13.0.0
  - @goodstate/time@13.0.0
  - @goodstate/cache@13.0.0
  - @goodstate/id@13.0.0
  - @goodstate/observable@13.0.0

## 12.0.0

### Patch Changes

- b85b326: Every package now declares `"sideEffects": false`, so bundlers such as webpack can drop the modules you don't import.
- Updated dependencies [b85b326]
- Updated dependencies [b85b326]
  - @goodstate/cache@12.0.0
  - @goodstate/guards@12.0.0
  - @goodstate/id@12.0.0
  - @goodstate/observable@12.0.0
  - @goodstate/time@12.0.0

## 11.1.1

### Patch Changes

- dae3bf2: Reading `RGA.current` right after assigning it no longer rebuilds the order from every position the list has recorded, so `Store.query` is faster after a `Store.mutate` that adds, removes or moves array items. The saving grows with the number of moves a list has seen. A list still rebuilds its order after a merge.
- @goodstate/cache@11.1.1
  - @goodstate/guards@11.1.1
  - @goodstate/id@11.1.1
  - @goodstate/observable@11.1.1
  - @goodstate/time@11.1.1

## 11.1.0

### Patch Changes

- Updated dependencies [096b8da]
- Updated dependencies [096b8da]
  - @goodstate/time@11.1.0
  - @goodstate/cache@11.1.0
  - @goodstate/guards@11.1.0
  - @goodstate/id@11.1.0
  - @goodstate/observable@11.1.0

## 11.0.1

### Patch Changes

- @goodstate/cache@11.0.1
  - @goodstate/guards@11.0.1
  - @goodstate/id@11.0.1
  - @goodstate/observable@11.0.1
  - @goodstate/time@11.0.1

## 11.0.0

### Major Changes

- e2e926b: Replaces `LWWMap` with `GMap`, a grow-only map that keeps the fields of both sides when it merges, so an older app version no longer drops fields inside objects that a newer version added. New root properties are still ignored by older versions.

  Import it from `@goodstate/entities/kinds/g-map` instead of `@goodstate/entities/kinds/lww-map`, and rename `LWWMap` to `GMap`. Merging two maps takes the union of their field names and merges fields with the same name. Fields can't be removed from a `GMap`. The store keeps fields your schema doesn't declare and merges them, but `query` results and `mutate` drafts show only the declared fields. Fields dropped from a schema stay in synced and persisted data, hidden. `encode()` and `onChange` payloads now carry undeclared fields. Persist one entry per root, because whole-snapshot persistence still loses new root properties across versions.

  Encoded maps now use the kind `"GMap"`. Persisted `LWWMap` data no longer loads: decoding it reports `EntityKindUnknownError` and the replica starts from defaults. App versions from before and after this release can't sync with each other, so upgrade every client.

### Patch Changes

- Updated dependencies [e2e926b]
  - @goodstate/time@11.0.0
  - @goodstate/cache@11.0.0
  - @goodstate/guards@11.0.0
  - @goodstate/id@11.0.0
  - @goodstate/observable@11.0.0

## 10.0.1

### Patch Changes

- @goodstate/cache@10.0.1
  - @goodstate/guards@10.0.1
  - @goodstate/id@10.0.1
  - @goodstate/observable@10.0.1
  - @goodstate/time@10.0.1

## 10.0.0

### Patch Changes

- @goodstate/cache@10.0.0
  - @goodstate/guards@10.0.0
  - @goodstate/id@10.0.0
  - @goodstate/observable@10.0.0
  - @goodstate/time@10.0.0

## 9.0.0

### Major Changes

- 3538fa4: `entities` and `assertDecodable` moved from `@goodstate/entities/codable` to `@goodstate/entities/codec`, and `@goodstate/entities/entity` no longer re-exports `Encoded`. Import `Encoded` from `@goodstate/entities/codable`.
- 3538fa4: Entities throw their own errors from new `@goodstate/entities/errors/*` entries, one per error, instead of `TypeError`. Each extends `EntityError`, which extends `Error`.

  - `EncodedEntityMalformedError` when an encoded entity, or the data or metadata of its kind, has the wrong shape.
  - `EntityKindUnknownError` when `metadata.kind` names no registered entity class.
  - `EntityMismatchError` from `Entity.assert`, `LWWRegister.assert`, `LWWMap.assert` and `RGA.assert`.
  - `RGAItemsUnplacedError` when an encoded `RGA` has items its positions don't order, and its message lists their keys.

  Code that catches `TypeError` from `Codec.decode`, `Store.merge` or an `assert` method no longer catches these. Catch `EntityError` or a specific subclass instead. The messages changed too, so match on the class, not the text.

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

- 3538fa4: `LWWMap` keeps a field named `__proto__` when it's encoded and decoded. Before, `encode()` dropped the field and `decode()` replaced the decoded map's prototype instead of adding the field.
- Updated dependencies [3538fa4]
  - @goodstate/time@9.0.0
  - @goodstate/cache@9.0.0
  - @goodstate/guards@9.0.0
  - @goodstate/id@9.0.0
  - @goodstate/observable@9.0.0

## 8.0.0

### Patch Changes

- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
- Updated dependencies [2c4d26a]
  - @goodstate/observable@8.0.0
  - @goodstate/cache@8.0.0
  - @goodstate/guards@8.0.0
  - @goodstate/id@8.0.0
  - @goodstate/time@8.0.0

## 7.0.3

### Patch Changes

- @goodstate/cache@7.0.3
  - @goodstate/guards@7.0.3
  - @goodstate/id@7.0.3
  - @goodstate/observable@7.0.3
  - @goodstate/time@7.0.3

## 7.0.2

### Patch Changes

- 089a06c: Releases are now built and published by GitHub Actions with a provenance attestation, so npm shows which commit and workflow a version came from. Nothing in the API changed.
- Updated dependencies [089a06c]
  - @goodstate/cache@7.0.2
  - @goodstate/guards@7.0.2
  - @goodstate/id@7.0.2
  - @goodstate/observable@7.0.2
  - @goodstate/time@7.0.2

## 7.0.1

### Patch Changes

- 60eb15a: All `@goodstate/*` packages now share one version number and are released together. Install the same version of every `@goodstate/*` package you use. Nothing in the API changed.
- Updated dependencies [60eb15a]
  - @goodstate/cache@7.0.1
  - @goodstate/guards@7.0.1
  - @goodstate/id@7.0.1
  - @goodstate/observable@7.0.1
  - @goodstate/time@7.0.1

## 6.0.0

### Major Changes

- a91d14d: The package scope is now `@goodstate`. Replace `@nn/` with `@goodstate/` in your dependencies and imports. Nothing else in the API changed.

### Patch Changes

- Updated dependencies [a91d14d]
  - @goodstate/cache@2.0.0
  - @goodstate/observable@4.0.0
  - @goodstate/time@2.0.0
  - @goodstate/guards@0.5.0
  - @goodstate/id@0.3.0

## 5.0.0

### Major Changes

- 2f48d17: `RGA.find(key)` is renamed to `RGA.get(key)`, matching `LWWMap.get`, and `RGA.map` is removed. To derive a list that keeps the removed keys, build it from the items and `tombstones`.

  ```ts
  // Before
  list.find(key);
  list.map((item) => next(item));

  // After
  list.get(key);
  new RGA(
  	list.current.map((item) => next(item)),
  	list.key,
  	list.tombstones,
  );
  ```

### Minor Changes

- 2f48d17: `RGA` is iterable and exposes its removed keys as a read-only `tombstones` set. Iteration runs over the items present when it starts, so adding or removing items inside the loop is safe. `tombstones` is a live view that reflects later removals, including ones a merge brings in.

## 4.2.2

### Patch Changes

- e76db28: Add `Time.receive(remote)`. It moves the clock forward to a later remote time, so the next `Time.now()` is strictly after it even when the local wall clock is behind. Call it with every time received from another replica. Older times are ignored.

  `LWWRegister.decode` now calls `Time.receive`, so a write made after decoding a remote register wins over it even when the local wall clock is behind.

- Updated dependencies [e76db28]
  - @nn/time@1.2.0

## 4.2.1

### Patch Changes

- Updated dependencies [91a6bc5]
- Updated dependencies [91a6bc5]
  - @nn/cache@1.0.0
  - @nn/time@1.1.1

## 4.2.0

### Minor Changes

- ac071bc: Add `RGA#size` and `RGA#keys()` to count a list's rows and walk their keys in order without copying the rows, as `current` does.

## 4.1.0

### Minor Changes

- 2dac556: Add `RGA#size` and `RGA#keys()` to count a list's rows and walk their keys in order without copying the rows, as `current` does.

## 4.0.0

### Major Changes

- be7c2b2: Keep rows removed from an `RGA` removed when replicas merge. Before, a merge with a replica that still held the row brought it back.

  Removal is now permanent. A `push` under a removed key is ignored, and so is a row whose key was dropped by assigning `current`. If you removed a row and pushed it back under the same key, give it a new key instead. `RGA#map` transforms the rows into a new list that keeps the removed keys.

  `encode()` adds the removed keys to `metadata.tombstones`, so encoded lists change shape even when nothing was removed. Decoding requires the field, so lists encoded by earlier versions no longer decode and throw `Invalid encoded RGA.`

  `RGA.merge` uses the ES2025 `Set` methods `union` and `difference`, so the package now needs Node 22 or later, or a browser from 2024 or later (Chrome 122, Firefox 127, Safari 17).

## 3.1.0

### Minor Changes

- 23da839: Ship compiled ES modules with type declarations and source maps from `dist`, so the package works without compiling TypeScript from `node_modules`.

  Import paths stay the same.

### Patch Changes

- 23da839: Depend on other `@nn/*` packages through caret ranges instead of exact versions, so compatible releases share one installed copy instead of duplicating it.
- Updated dependencies [23da839]
- Updated dependencies [23da839]
  - @nn/guards@0.4.0
  - @nn/id@0.2.0
  - @nn/observable@3.1.0
  - @nn/time@1.1.0

## 3.0.1

### Patch Changes

- 8abc710: Point `homepage` and `repository` to each package's own directory, so npm links open the right README and source.
- 8abc710: Document installation, requirements, and usage in the package README.
- Updated dependencies [8abc710]
- Updated dependencies [8abc710]
  - @nn/guards@0.3.1
  - @nn/id@0.1.1
  - @nn/observable@3.0.2
  - @nn/time@1.0.1

## 3.0.0

### Major Changes

- 56346fc: Renames every subpath export to kebab-case, so import paths match the file names. The old paths no longer resolve.

  Update your imports:

  | Before                           | After                             |
  | -------------------------------- | --------------------------------- |
  | `@nn/entities/Entity`            | `@nn/entities/entity`             |
  | `@nn/entities/Codable`           | `@nn/entities/codable`            |
  | `@nn/entities/Codec`             | `@nn/entities/codec`              |
  | `@nn/entities/kinds/LWWRegister` | `@nn/entities/kinds/lww-register` |
  | `@nn/entities/kinds/LWWMap`      | `@nn/entities/kinds/lww-map`      |
  | `@nn/entities/kinds/RGA`         | `@nn/entities/kinds/rga`          |

  The exported names are unchanged, so only the module path changes:

  ```ts
  // after
  import { LWWMap } from "@nn/entities/kinds/lww-map";
  // before
  import { LWWMap } from "@nn/entities/kinds/LWWMap";
  ```

### Patch Changes

- Updated dependencies [56346fc]
- Updated dependencies [56346fc]
  - @nn/guards@0.2.0
  - @nn/observable@3.0.0

## 2.0.0

### Major Changes

- ffb3760: Fixes decoding of entities encoded by a minified build, which failed with `Unknown entity kind`, by giving every entity an explicit `kind`.

  The `Entity` constructor now takes the kind as its first argument and exposes it as the instance's `kind`. `encode()` writes `metadata.kind` from it instead of the class name, so a bundler that renames classes no longer changes it. Entries a minified build already stored carry the renamed class name and still fail to decode.

  Subclasses of `Entity` must pass their kind to `super`. `Decodable` no longer requires `name`.

  ```ts
  // After
  class Counter extends Entity<number> {
  	constructor(key?: string) {
  		super("Counter", key);
  	}
  }
  // Before
  class Counter extends Entity<number> {
  	constructor(key?: string) {
  		super(key);
  	}
  }
  ```

## 1.0.0

### Major Changes

- 8fcddf4: Gives every entity a `key`. Pass one to the constructor, or the entity generates a UUID v4 through `ID.create()` from `@nn/id`. Supplied keys, including keys restored from storage, are kept exactly.

  Generated keys carry no chronological order. The runtime must provide native `globalThis.crypto.randomUUID()`; browsers must run in a secure context.

- 8fcddf4: Replaces `Collection` and `Slice` with `RGA`, a list of child entities. Import it from `@nn/entities/kinds/RGA`; `@nn/entities/Collection` is gone.

  ```ts
  import { RGA } from "@nn/entities/kinds/RGA";

  const tickets = new RGA([row]);

  tickets.find(row.key);
  tickets.push(other);
  tickets.remove(row.key);
  ```

  Items are stored by their `key`, so `find`, `remove` and `merge` do not scan the list. Adding an item whose key is already present merges it into the existing item instead of adding a duplicate. `merge` takes another `RGA` and notifies the delegate only when it adds items. `current` returns a new array on every read.

  Items keep insertion order. `RGA` does not order concurrent inserts yet.

- 8fcddf4: Entities report changes to a single `delegate` instead of `subscribe` listeners. The delegate implements `EntityDelegate.entityDidChange(entity, child?)`, where `child` is the direct child whose change caused it. Assigning a new delegate replaces the previous one, and `undefined` detaches it. `LWWMap` and `RGA` become the delegate of their children.

  ```ts
  entity.subscribe(() => {}); // before
  entity.delegate = { entityDidChange(entity, child) {} }; // after
  ```

- 8fcddf4: Adds an abstract `encode` to `Entity`. Each entity encodes itself into an `Encoded` record of its key, data and `metadata.kind`, so persistence no longer has to know the concrete entity classes.

  `LWWRegister` stores its timestamp in the metadata, `LWWMap` encodes its fields and `RGA` encodes its items in order. Custom `Entity` subclasses must implement `encode`:

  ```ts
  const map = new LWWMap({ name: new LWWRegister("John", "name") }, "person");

  map.encode(); // { key: "person", data: { name: { key: "name", data: "John", metadata: { kind: "LWWRegister", timestamp: "…" } } }, metadata: { kind: "LWWMap" } }
  ```

- 8fcddf4: Groups the concrete entity kinds under `@nn/entities/kinds`, separate from the shared `Entity`, `Codable` and `Codec` modules. Update imports:

  ```diff
  -import { LWWMap } from "@nn/entities/LWWMap";
  +import { LWWMap } from "@nn/entities/kinds/LWWMap";
  ```

  The same applies to `@nn/entities/LWWRegister` and `@nn/entities/RGA`.

- ccda516: Turns `Entity` into an abstract base class generic over the value it holds.

  Subclasses have to implement `current` and `merge`. The separate `Mergeable` interface is gone, since `merge` is part of `Entity`.

  `LWWMap` takes a record of entities rather than raw values, which lets you nest any entity inside it:

  ```ts
  // Before
  new LWWMap({ title: "Buy milk" });

  // After
  new LWWMap({ title: new LWWRegister("Buy milk") });
  ```

  Also adds `@nn/entities/Entity` to the package exports.

- 431ad32: `LWWMap.current` returns the record of child entities instead of a plain object of their values, and the map no longer mirrors its properties onto the instance.

  Reading a property used to unwrap it, which hid the entity and made nesting hard to reason about. Going through the child entity keeps every level of a nested map the same shape:

  ```ts
  const map = new LWWMap({ name: new LWWRegister("John") });

  // Before
  map.current.name; // "John"
  map.name = "Jane";

  // After
  map.current.name.current; // "John"
  map.current.name.current = "Jane";
  ```

  The `current` setter takes entities too, so `set` replaces a property with a new entity rather than a raw value:

  ```ts
  map.set((current) => ({ ...current, name: new LWWRegister("Jane") }));
  ```

  `JSON.stringify(map)` is unchanged and still returns the plain values.

- 8fcddf4: Defines the stored `Entry<Data, Metadata>` shape of `key`, `data` and `metadata` in `@nn/repository` as a structural slot. `@nn/entities/Codec` encodes entities to the `Encoded` shape from `@nn/entities/Codable`, which fits that slot without a dependency between the packages, and decodes any stored value. `get` and `set` are addressed by name and typed to the entry:

  ```ts
  // Before
  await repository.set("tickets", record, "tickets");
  const stored = await repository.get<unknown>("tickets", "tickets");

  // After
  await repository.set("tickets", entry);
  const stored = await repository.get("tickets");
  ```

  `init(schema)` stays. `delete` and `getAll` leave the interface; `IndexDbRepository` still offers them, with `getAll` returning `Entry[]`. Every `Repository` implementation has to follow the new `get` and `set`.

  `@nn/entities` newly exports `./Codec` with the `Codec` class.

  `IndexDbRepository` keeps its object store per schema property and stores each root's entry under the root name in that store. `set` and `delete` resolve only after their transaction commits, so an aborted transaction rejects the write instead of reporting a successful save.

### Minor Changes

- 8fcddf4: Add `Time.epoch()` to create timestamps for untouched defaults, with the same serialized value across replicas.

  Epoch timestamps use the nil UUID (`00000000-0000-0000-0000-000000000000`) as their replica ID.

  Schema-derived register defaults use epoch so persisted writes take precedence. Ordinary `new LWWRegister(value, key)` construction still timestamps a first write with `Time.now()`, and restored values keep their saved timestamps.

- 8fcddf4: Export `InferValueType<Value>` from `@nn/entities/Entity` to infer plain value types recursively from registers, maps, and collections.
- 8fcddf4: Adds a static `is` type guard to every entity class, so you can branch on an entity kind and keep the type.

  `LWWMap.is(value)` takes an `unknown` value and narrows it to `LWWMap`:

  ```ts
  import { LWWMap } from "@nn/entities/kinds/LWWMap";

  if (LWWMap.is(entity)) {
  	entity.get("title"); // Entity | undefined
  }
  ```

  `Entity.is` matches any entity, and `LWWRegister`, `LWWMap` and `RGA` override it with their own. The guards check the instance, so a plain object that looks like an entity does not pass.

  Each class also has a static `assert` that narrows the same way but throws a `TypeError` when the value is not that entity:

  ```ts
  LWWMap.assert(entity);
  entity.get("title"); // Entity | undefined
  ```

- 8fcddf4: Adds decoding of encoded entities. Each entity encodes its constructor name as `metadata.kind` and gains a static `decode` that rebuilds it, passing nested entities to a `Decoder`. `@nn/entities/Codable` exports the `Encodable`, `Decodable`, `Decoder` and `Encoded` contracts. `LWWMap.get` and `LWWMap.merge` no longer treat inherited `Object.prototype` members, such as `constructor`, as fields.

  ```ts
  LWWRegister.decode(register.encode()); // an LWWRegister equal to register
  ```

- 431ad32: Adds `Entity.set(updater)`, one method every entity shares for writing without an assignment.

  ```ts
  language.set((current) => (current === "cs" ? "en" : "cs"));
  ```

  The updater receives the current value and returns the next one, so a write always reads from the current state. Assigning to `current` keeps working.

- 431ad32: Adds `toJSON` to `Entity`, so `JSON.stringify` on an entity returns its current value.

  ```ts
  const map = new LWWMap({ name: new LWWRegister("John") });

  JSON.stringify(map); // '{"name":"John"}'
  ```

- 8fcddf4: Add `LWWMap.get()` for reading one field entity by name.
- 8fcddf4: Stamps every `Time` with the replica that minted it, making timestamp order total.

  Two replicas that wrote in the same millisecond could mint the same `⟨time, counter⟩`. Neither was `isAfter` the other, so `LWWRegister.merge` took no branch: it returned having changed nothing, and the two replicas kept different values while reporting a successful merge. The tie was unreachable within one process, because the shared counter separates two stamps minted in the same millisecond, so this only ever happened across devices.

  `Time` takes the identity of the replica that minted it as a third argument, defaulting to the one the process generates at load. `compare` orders by physical time, then logical time, then that identity, and `isAfter` is defined as `compare(other) > 0`.

  ```ts
  const mine = new Time(1731242350776, 0, "9f1d0b07-…");
  const theirs = new Time(1731242350776, 0, "a01d0b07-…");

  theirs.isAfter(mine); // true, where both were false before
  mine.compare(theirs); // -1
  ```

  Because the order is total, `isAfter` is now true in exactly one direction for any two distinct timestamps. `LWWRegister.merge` and `RGA` element ordering rely on that: a merge of two replicas that stamped the same instant converges, and converges on the same value whichever direction it runs in.

  The serialized form gains a third part, `<ISO 8601 time>+<hex counter>+<replica id>`. It is still fixed width and still sorts lexicographically in comparison order. `Time.fromTimestamp` requires all three parts rather than defaulting the identity, so stored timestamps written before this release must be discarded.

  ```ts
  Time.fromTimestamp("2024-11-10T12:39:10.776Z+00002"); // throws TimestampMalformedError
  ```

  The identity is internal: there is no accessor to read it from a `Time` and no way to supply the process one. Each start therefore generates a fresh identity, so a device is a new replica on every run. That is safe — a fresh UUID never collides and merges stay deterministic — but the set of identities in stored data grows with session count rather than device count, and there is no stable per-device identity to key sync state or debugging on.

  `Time` gains `compare` and now depends on `@nn/id`, so importing it requires `crypto.randomUUID()` at module load rather than at first use.

### Patch Changes

- 8fcddf4: `LWWRegister.decode`, `LWWMap.decode` and `RGA.decode` now accept any `Encoded` entry and validate their own shape: a register needs a string `metadata.timestamp`, a map needs object `data` and a list needs array `data`. Malformed entries throw `TypeError("Invalid encoded <kind>.")` instead of failing with an unrelated error. `Decoder.decode` takes `unknown`, since `Codec.decode` validates each nested entry.
- 8fcddf4: Declares the package as an ES module with `"type": "module"`, so Node loads its source as ESM instead of guessing the format.
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
- Updated dependencies [06e1f11]
- Updated dependencies [8fcddf4]
- Updated dependencies [8fcddf4]
  - @nn/time@1.0.0
  - @nn/observable@1.0.0
  - @nn/guards@0.1.0
  - @nn/id@0.1.0
