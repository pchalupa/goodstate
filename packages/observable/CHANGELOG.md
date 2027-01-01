# @goodstate/observable

## 16.0.0

### Patch Changes

- fceb0c2: Shortens API summaries in editor hovers so examples and usage constraints are easier to find.
- 3e9441d: The README now starts with installation steps and a usage example you can try in your project.

## 15.0.0

No changes in this release.

## 14.0.0

### Major Changes

- 609b395: Private class members are now JavaScript `#private` fields, so internal state is no longer reachable through bracket access such as `store["root"]`, and it no longer shows up in `Object.keys` or spreads of class instances.

  If you wrap Goodstate instances in a Proxy-based reactivity library such as Vue's `reactive` or MobX's `observable`, their methods now throw a `TypeError`. Opt them out of proxying instead, for example with Vue's `markRaw(store)`.

### Patch Changes

- a58ae84: Rewrite the doc comments of every public export, so editor hovers explain what it does, which errors it throws and its defaults, and show an example that starts with its import.

## 13.2.0

No changes in this release.

## 13.1.0

No changes in this release.

## 13.0.0

No changes in this release.

## 12.0.0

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

### Major Changes

- 2c4d26a: Removes `Observable.unsubscribe(observer)`. Call the function that `subscribe` or `once` returns, or pass a `signal` to `subscribe`, which also removes the subscription's abort listener.

  ```ts
  // Before
  changes.subscribe(listener);
  changes.unsubscribe(listener);

  // After
  const unsubscribe = changes.subscribe(listener);
  unsubscribe();
  ```

  Subscribing the same observer twice now adds two subscriptions, and each returned function removes only its own.

### Minor Changes

- 2c4d26a: Adds `Observable.once(observer)` to listen for just the next notification. It returns an unsubscribe function so you can cancel before that notification arrives.
- 2c4d26a: `Observable.subscribe` accepts a `signal` option that unsubscribes the observer when it aborts, so one `AbortController` can clean up subscriptions and event listeners together.

  ```ts
  changes.subscribe(listener, { signal: controller.signal });
  ```

## 7.0.3

No changes in this release.

## 7.0.2

### Patch Changes

- 089a06c: Releases are now built and published by GitHub Actions with a provenance attestation, so npm shows which commit and workflow a version came from. Nothing in the API changed.

## 7.0.1

### Patch Changes

- 60eb15a: All `@goodstate/*` packages now share one version number and are released together. Install the same version of every `@goodstate/*` package you use. Nothing in the API changed.

## 4.0.0

### Major Changes

- a91d14d: The package scope is now `@goodstate`. Replace `@nn/` with `@goodstate/` in your dependencies and imports. Nothing else in the API changed.

## 3.1.0

### Minor Changes

- 23da839: Ship compiled ES modules with type declarations and source maps from `dist`, so the package works without compiling TypeScript from `node_modules`.

  Import paths stay the same.

## 3.0.2

### Patch Changes

- 8abc710: Point `homepage` and `repository` to each package's own directory, so npm links open the right README and source.
- 8abc710: Document installation, requirements, and usage in the package README.

## 3.0.1

### Patch Changes

- 5d1e50e: `Observable.notify` calls every observer even when one throws, then rethrows the first error, so one failing observer no longer hides the notification from the rest.

## 3.0.0

### Major Changes

- 56346fc: Renames the `@nn/observable/Observable` subpath export to `@nn/observable/observable`, so the import path matches the file name. The old path no longer resolves. The root `@nn/observable` export is unchanged.

  ```ts
  // before
  import { Observable } from "@nn/observable/Observable";
  // after
  import { Observable } from "@nn/observable/observable";
  ```

## 2.0.0

### Major Changes

- b04e31b: Renames `Subject` to `Observable` and its export path from `@nn/observable/Subject` to `@nn/observable/Observable`.

  ```ts
  // After
  import { Observable, type Unsubscribe } from "@nn/observable/Observable";
  // Before
  import { Subject, type Unsubscribe } from "@nn/observable/Subject";
  ```

  The `Observer` and `Unsubscribe` types are exported from the new path too.

  `Observable` and `Observer` now take an optional tuple of arguments that `notify()` passes to every observer, for example `new Observable<[ReadonlySet<Entity>]>()`. Without it they behave as before, with observers called without arguments.

## 1.0.0

### Major Changes

- 8fcddf4: Renames `@nn/event-emitter` to `@nn/observable` and replaces its contents. `EventEmitter`, `Observable` and `Callback` are removed.

  The package root exports `Delegatable<Delegate>`, an interface that declares a single optional `delegate` slot:

  ```ts
  import type { Delegatable } from "@nn/observable";

  class Producer implements Delegatable<ProducerDelegate> {
  	public delegate?: ProducerDelegate;
  }
  ```

  `Unsubscribe` moves to `@nn/observable/Subject`.

- 06e1f11: Adds a store

### Minor Changes

- 8fcddf4: Adds `Subject` for notifying many observers. `subscribe(observer)` returns the function that removes it, `unsubscribe(observer)` removes it directly, and `notify()` calls every subscribed observer with no arguments.

  ```ts
  import { Subject } from "@nn/observable/Subject";

  const changes = new Subject();
  const unsubscribe = changes.subscribe(() => {});

  changes.notify();
  unsubscribe();
  ```

  `@nn/observable/Subject` also exports the `Observer` and `Unsubscribe` types.

### Patch Changes

- 8fcddf4: Declares the package as an ES module with `"type": "module"`, so Node loads its source as ESM instead of guessing the format.
