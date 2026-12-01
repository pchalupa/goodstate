---
"@goodstate/sse-sync": patch
---

`SseSync` now rejects a push that the server answers with an error status, so the error reaches `onError` the same way as any other failed push.
