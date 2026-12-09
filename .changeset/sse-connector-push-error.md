---
"@goodstate/sse-connector": minor
---

A failed push now throws `SsePushError` with the response `status`, so error listeners can tell it apart. It extends `SseConnectorError`, the base class of the package's errors. Import them from `@goodstate/sse-connector/errors/sse-push-error` and `@goodstate/sse-connector/errors/sse-connector-error`.
