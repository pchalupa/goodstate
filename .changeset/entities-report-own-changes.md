---
"@goodstate/entities": major
---

Entities now report only their own change, and `Entity.revision` is gone. `EntityDelegate.entityDidChange(entity)` no longer gets a `child` argument, and `GMap` and `RGA` no longer pass on their children's changes or set their children's `delegate`.

A delegate on a map or a list used to hear every change below it. It now hears only the map or list itself changing, such as a list gaining a row. To hear a field or a row change, assign a delegate to that entity. If you compared `entity.revision` to see whether an entity changed, count the calls in your own delegate instead. Apps that only use `Store` don't need to change anything.
