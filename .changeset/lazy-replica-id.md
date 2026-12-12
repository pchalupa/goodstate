---
"@goodstate/time": patch
---

Generate the replica ID on first use instead of on import, so `@goodstate/time` and the packages that use it load on Cloudflare Workers, which forbid generating random values in global scope.
