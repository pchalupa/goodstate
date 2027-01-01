# @goodstate/id

## 16.0.0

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

No changes in this release.

## 7.0.3

No changes in this release.

## 7.0.2

### Patch Changes

- 089a06c: Releases are now built and published by GitHub Actions with a provenance attestation, so npm shows which commit and workflow a version came from. Nothing in the API changed.

## 7.0.1

### Patch Changes

- 60eb15a: All `@goodstate/*` packages now share one version number and are released together. Install the same version of every `@goodstate/*` package you use. Nothing in the API changed.

## 0.3.0

### Minor Changes

- a91d14d: The package scope is now `@goodstate`. Replace `@nn/` with `@goodstate/` in your dependencies and imports. Nothing else in the API changed.

## 0.2.0

### Minor Changes

- 23da839: Ship compiled ES modules with type declarations and source maps from `dist`, so the package works without compiling TypeScript from `node_modules`.

  Import paths stay the same.

## 0.1.1

### Patch Changes

- 8abc710: Point `homepage` and `repository` to each package's own directory, so npm links open the right README and source.
- 8abc710: Document installation, requirements, and usage in the package README.

## 0.1.0

### Minor Changes

- 8fcddf4: Adds `ID.create(): string` for local UUID v4 generation without replica coordination. Import `ID` from `@nn/id`; returned strings are opaque identities with no chronological ordering guarantee.

  Requires native `globalThis.crypto.randomUUID()`. Browsers must run in a secure context. Generation errors propagate to the caller.
