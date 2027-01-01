# @goodstate/schema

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

### Patch Changes

- @goodstate/guards@15.0.0

## 14.0.0

### Major Changes

- 609b395: Private class members are now JavaScript `#private` fields, so internal state is no longer reachable through bracket access such as `store["root"]`, and it no longer shows up in `Object.keys` or spreads of class instances.

  If you wrap Goodstate instances in a Proxy-based reactivity library such as Vue's `reactive` or MobX's `observable`, their methods now throw a `TypeError`. Opt them out of proxying instead, for example with Vue's `markRaw(store)`.

### Patch Changes

- a58ae84: Rewrite the doc comments of every public export, so editor hovers explain what it does, which errors it throws and its defaults, and show an example that starts with its import.
- Updated dependencies [a58ae84]
  - @goodstate/guards@14.0.0

## 13.2.0

### Minor Changes

- 0ad428f: Ship agent skills with the package, so coding agents learn to use Goodstate from the version you install. The Agent skills section of the [Goodstate README](https://github.com/pchalupa/goodstate#agent-skills) shows how to link them for your package manager and agent.

### Patch Changes

- @goodstate/guards@13.2.0

## 13.1.0

### Patch Changes

- Updated dependencies [63db6d6]
  - @goodstate/guards@13.1.0

## 13.0.0

### Minor Changes

- 13c1741: Add a static `is` guard to every error class, so `BackupMalformedError.is(error)` narrows a caught value without `instanceof`.

### Patch Changes

- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
- Updated dependencies [13c1741]
  - @goodstate/guards@13.0.0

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

### Minor Changes

- b85b326: Add `schema.toJSONSchema()` and `Schema.fromJSONSchema(document)`, which convert a `Schema` to and from a JSON Schema 2020-12 document, so you can store a schema next to your data or send it to a server.

  Every node is written inline, with its title and description beside it. A shape that isn't one of the built-in shapes throws a `ShapeUnsupportedError`. `fromJSONSchema` reads exactly what `toJSONSchema` writes. Anything else, such as `minLength`, `anyOf` or an optional property, throws a `JSONSchemaUnsupportedError` whose message names what it couldn't read.

  Import the errors from `@goodstate/schema/errors/shape-unsupported-error` and `@goodstate/schema/errors/json-schema-unsupported-error`. Both extend `SchemaError` from `@goodstate/schema/errors/schema-error`.

### Patch Changes

- b85b326: Every package now declares `"sideEffects": false`, so bundlers such as webpack can drop the modules you don't import.
- Updated dependencies [b85b326]
- Updated dependencies [b85b326]
  - @goodstate/guards@12.0.0

## 11.1.1

No changes in this release.

## 11.1.0

No changes in this release.

## 11.0.1

No changes in this release.

## 11.0.0

No changes in this release.

## 10.0.1

No changes in this release.

## 10.0.0

No changes in this release.

## 9.0.0

No changes in this release.

## 8.0.0

No changes in this release.

## 7.0.3

No changes in this release.

## 7.0.2

### Patch Changes

- 089a06c: Releases are now built and published by GitHub Actions with a provenance attestation, so npm shows which commit and workflow a version came from. Nothing in the API changed.

## 7.0.1

### Patch Changes

- 60eb15a: All `@goodstate/*` packages now share one version number and are released together. Install the same version of every `@goodstate/*` package you use. Nothing in the API changed.

## 3.0.0

### Major Changes

- a91d14d: The package scope is now `@goodstate`. Replace `@nn/` with `@goodstate/` in your dependencies and imports. Nothing else in the API changed.

## 2.1.0

### Minor Changes

- 23da839: Ship compiled ES modules with type declarations and source maps from `dist`, so the package works without compiling TypeScript from `node_modules`.

  Import paths stay the same.

## 2.0.1

### Patch Changes

- 8abc710: Point `homepage` and `repository` to each package's own directory, so npm links open the right README and source.
- 8abc710: Document installation, requirements, and usage in the package README.

## 2.0.0

### Major Changes

- 56346fc: Renames every schema class subpath export to kebab-case, so import paths match the file names. The old paths no longer resolve. The root `@nn/schema` export is unchanged.

  Update your imports:

  | Before                         | After                           |
  | ------------------------------ | ------------------------------- |
  | `@nn/schema/ArraySchema`       | `@nn/schema/array-schema`       |
  | `@nn/schema/BooleanSchema`     | `@nn/schema/boolean-schema`     |
  | `@nn/schema/EnumerationSchema` | `@nn/schema/enumeration-schema` |
  | `@nn/schema/NumberSchema`      | `@nn/schema/number-schema`      |
  | `@nn/schema/ObjectSchema`      | `@nn/schema/object-schema`      |
  | `@nn/schema/StringSchema`      | `@nn/schema/string-schema`      |

  The exported names are unchanged, so only the module path changes:

  ```ts
  // after
  import { ObjectSchema } from "@nn/schema/object-schema";
  // before
  import { ObjectSchema } from "@nn/schema/ObjectSchema";
  ```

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

## 1.0.0

### Major Changes

- ed3de4a: Exports every schema class from its own subpath and adds a static `is` type guard to each, so you can branch on a schema shape and keep the type.

  ```ts
  import { ArraySchema } from "@nn/schema/ArraySchema";

  if (ArraySchema.is(shape)) {
  	shape.items; // Schema
  }
  ```

  Import `StringSchema`, `NumberSchema`, `BooleanSchema`, `ObjectSchema` and `ArraySchema` from `@nn/schema/<ClassName>`. `Schema.is` matches any schema. The guards check the instance, not the `type` field, so a plain object that looks like a schema does not pass.

  The package root keeps the builders and the `Schema` type but no longer exports the `ArraySchema` and `ObjectSchema` types. `Infer` is renamed `InferStateType`:

  ```ts
  import type { Infer } from "@nn/schema"; // before
  import type { InferStateType } from "@nn/schema"; // after
  ```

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

### Patch Changes

- 8fcddf4: Declares the package as an ES module with `"type": "module"`, so Node loads its source as ESM instead of guessing the format.
