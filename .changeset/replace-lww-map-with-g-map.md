---
"@goodstate/entities": major
"@goodstate/store": major
---

Replaces `LWWMap` with `GMap`, a grow-only map that keeps the fields of both sides when it merges, so an older app version no longer drops fields inside objects that a newer version added. New root properties are still ignored by older versions.

Import it from `@goodstate/entities/kinds/g-map` instead of `@goodstate/entities/kinds/lww-map`, and rename `LWWMap` to `GMap`. Merging two maps takes the union of their field names and merges fields with the same name. Fields can't be removed from a `GMap`. The store keeps fields your schema doesn't declare and merges them, but `query` results and `mutate` drafts show only the declared fields. Fields dropped from a schema stay in synced and persisted data, hidden. `encode()` and `onChange` payloads now carry undeclared fields. Persist one entry per root, because whole-snapshot persistence still loses new root properties across versions.

Encoded maps now use the kind `"GMap"`. Persisted `LWWMap` data no longer loads: decoding it reports `EntityKindUnknownError` and the replica starts from defaults. App versions from before and after this release can't sync with each other, so upgrade every client.
