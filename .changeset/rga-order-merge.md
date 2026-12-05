---
"@goodstate/entities": major
"@goodstate/store": minor
---

`RGA` row order now converges when replicas merge, and `RGA` can insert a row at a position and move a row.

New on every entity: `derive(transform)` returns the entity with each child replaced by `transform`'s result, leaving out children it returns `undefined` for. A replacement keeps the child's key. `RGA` keeps its tombstones and positions, doesn't tombstone the children it leaves out and leaves out replacements with a different key, `LWWMap` returns a new map of the kept fields, and `LWWRegister` returns itself. A custom `Entity` subclass must implement it. Assigning `current` makes the list hold exactly the given rows in the given order while moving as few as possible.

Removed from `RGA`: `push`, `remove`, `keys()`, the `tombstones` getter and the constructor's `tombstones` argument. Add, remove, insert and reorder rows by assigning `current`. Removed keys are listed in `encode().metadata.tombstones`.

The encoded form of `RGA` changes. `metadata.tombstones` is now a sorted array of removed row keys, and the new `metadata.positions` records every place a row has been put, as `{ key, after? }` under the position's timestamp. Decoding the earlier form throws `EncodedEntityMalformedError`, and there is no migration. Re-encode stored data from a replica that already runs this version, or discard and resync it.

Assigning `current` no longer notifies when nothing changes. `RGA.current` returns a frozen array and `LWWMap.current` a frozen object, so mutating them in place throws a `TypeError`. Return a new array or object from `set`, such as `list.set((rows) => [...rows].reverse())`. `LWWMap` copies the fields it's created from and assigning `current` replaces the fields object, so an object read from `current` earlier no longer reflects later assignments.

Merging an `RGA` notifies whenever it learns a new position, even when the visible order stays the same, so a snapshot saved on change keeps every move.

A persistence engine that holds data encoded before this change fails on load with `EncodedEntityMalformedError` until that data is cleared.

Merging and encoding a list cost more than before, because every position is kept and compared. An encoded snapshot of the store in the store memory test grew from 395,969 to 590,905 bytes, about 49% larger.

In `@goodstate/store`, reordering or inserting into a list inside a draft now changes the stored order. Before, a reorder was ignored and inserted items were appended. A row that an inner mutation removed and the draft re-created now lands at its position in the outer draft instead of at the end.
