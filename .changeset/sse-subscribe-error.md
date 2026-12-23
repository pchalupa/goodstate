---
"@goodstate/sse-connector": minor
---

When the stream closes for good before its first `snapshot`, `SseConnector` now rejects with `SseSubscribeError` instead of a plain `Error`. It extends `SseConnectorError`. Import it from `@goodstate/sse-connector/errors/sse-subscribe-error`.
