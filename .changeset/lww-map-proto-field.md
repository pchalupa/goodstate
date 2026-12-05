---
"@goodstate/entities": patch
---

`LWWMap` keeps a field named `__proto__` when it's encoded and decoded. Before, `encode()` dropped the field and `decode()` replaced the decoded map's prototype instead of adding the field.
