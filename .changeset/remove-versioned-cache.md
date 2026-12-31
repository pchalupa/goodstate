---
"@goodstate/cache": major
---

Removes `VersionedCache` and its `@goodstate/cache/versioned-cache` entry, because nothing in Goodstate uses it anymore.

If you imported it, keep a `WeakMap` from each object to its value and version yourself, and load the value again when the version differs.
