# @goodstate/guards

## 16.0.0

### Minor Changes

- 3eaa37a: Adds `isJSON` and `assertJSON`, which check that a value is JSON data at every level, and the `JSONValue` type they narrow it to.

  ```ts
  import { assertJSON } from "@goodstate/guards/assert-json";
  import { isJSON, type JSONValue } from "@goodstate/guards/is-json";

  isJSON({ tags: ["urgent", null] }); // true
  isJSON({ createdAt: new Date() }); // false

  assertJSON(settings, "Expected settings that JSON can hold.");

  const saved: JSONValue = settings;
  ```

- 3eaa37a: Adds `isMutableArray` and `assertMutableArray`, which narrow a value to an `unknown[]` you can edit in place. `isArray` and `assertArray` narrow it to a `readonly unknown[]`.

  ```ts
  import { assertMutableArray } from "@goodstate/guards/assert-mutable-array";
  import { isMutableArray } from "@goodstate/guards/is-mutable-array";

  if (isMutableArray(tags)) tags.push("urgent");

  assertMutableArray(labels, "Expected a list of labels.");
  labels.push("urgent");
  ```

  Frozen arrays pass both guards too, so use them only on an array you may edit.

### Patch Changes

- fceb0c2: Shortens API summaries in editor hovers so examples and usage constraints are easier to find.
- 3e9441d: The README now starts with installation steps and a usage example you can try in your project.

## 15.0.0

No changes in this release.

## 14.0.0

### Patch Changes

- a58ae84: Rewrite the doc comments of every public export, so editor hovers explain what it does, which errors it throws and its defaults, and show an example that starts with its import.

## 13.2.0

No changes in this release.

## 13.1.0

### Minor Changes

- 63db6d6: Add `isNull` and `assertNull` guards for values that must be null.

## 13.0.0

### Minor Changes

- 13c1741: Add `isBoolean` and `assertBoolean` guards for checking boolean values.
- 13c1741: Add a static `is` guard to every error class, so `BackupMalformedError.is(error)` narrows a caught value without `instanceof`.
- 13c1741: Add `isFunction` and `assertFunction` guards for checking function values.

## 12.0.0

### Major Changes

- b85b326: `assertArray`, `assertObject`, `assertPlainObject` and `assertString` now throw `AssertionFailedError` instead of a `TypeError`, so you can tell a failed guard apart from other failures. It extends the new `GuardError` base class, the parent of every `@goodstate/guards` error. `@goodstate/sse-connector` reports a malformed event to its delegate with this error too.

  Import them from `@goodstate/guards/errors/assertion-failed-error` and `@goodstate/guards/errors/guard-error`. If you caught a failed assertion with `error instanceof TypeError`, check for `AssertionFailedError` instead.

### Patch Changes

- b85b326: Every package now declares `"sideEffects": false`, so bundlers such as webpack can drop the modules you don't import.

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

## 0.5.0

### Minor Changes

- a91d14d: The package scope is now `@goodstate`. Replace `@nn/` with `@goodstate/` in your dependencies and imports. Nothing else in the API changed.

## 0.4.0

### Minor Changes

- 23da839: Ship compiled ES modules with type declarations and source maps from `dist`, so the package works without compiling TypeScript from `node_modules`.

  Import paths stay the same.

## 0.3.1

### Patch Changes

- 8abc710: Point `homepage` and `repository` to each package's own directory, so npm links open the right README and source.
- 8abc710: Document installation, requirements, and usage in the package README.

## 0.3.0

### Minor Changes

- dbd5b8a: Adds an optional `message` argument to `assertArray`, `assertObject`, `assertPlainObject`, and `assertString`. When given, it replaces the default `TypeError` message.

  ```ts
  assertPlainObject(value, "Expected a settings object.");
  ```

- dbd5b8a: Adds `assertPlainObject`, which throws a `TypeError` when the value isn't a plain object.

  ```ts
  import { assertPlainObject } from "@nn/guards/assert-plain-object";
  ```

- dbd5b8a: Adds `isString` and `assertString`. `isString` narrows a value to `string`, and `assertString` throws a `TypeError` when the value isn't one. Boxed `String` objects are rejected.

  ```ts
  import { assertString } from "@nn/guards/assert-string";
  import { isString } from "@nn/guards/is-string";
  ```

## 0.2.0

### Minor Changes

- 56346fc: Renames every subpath export to kebab-case, so import paths match the file names. This is a breaking change: the old paths no longer resolve.

  Update your imports:

  | Before                     | After                        |
  | -------------------------- | ---------------------------- |
  | `@nn/guards/isArray`       | `@nn/guards/is-array`        |
  | `@nn/guards/isObject`      | `@nn/guards/is-object`       |
  | `@nn/guards/isPlainObject` | `@nn/guards/is-plain-object` |
  | `@nn/guards/assertArray`   | `@nn/guards/assert-array`    |
  | `@nn/guards/assertObject`  | `@nn/guards/assert-object`   |

  The exported names are unchanged, so only the module path changes:

  ```ts
  // after
  import { isArray } from "@nn/guards/is-array";
  // before
  import { isArray } from "@nn/guards/isArray";
  ```

## 0.1.0

### Minor Changes

- 8fcddf4: Adds `@nn/guards`, a set of runtime type guards for narrowing `unknown` values. Import each guard from its own subpath:

  ```ts
  import { assertObject } from "@nn/guards/assertObject";
  import { isArray } from "@nn/guards/isArray";

  assertObject(value);

  if (isArray(value.tags)) value.tags.length;
  ```

  `isArray` and `isObject` narrow without throwing, `assertArray` and `assertObject` throw a `TypeError` when the value does not match, and `isPlainObject` accepts only objects whose prototype is `Object.prototype` or `null`.
