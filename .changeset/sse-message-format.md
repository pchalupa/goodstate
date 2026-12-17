---
"@goodstate/sse-connector": major
---

`SseConnector` speaks its own message format. The stream sends a `snapshot` event with the full state first and after every reconnect, `entries` events with the roots a change touched, and `failure` events with `{ code, message, fatal }`, which surface as the new `SseStreamError`. Both the stream and pushes carry a `client` query parameter, so a server can skip sending a client the changes its own push caused. A push's body is the data of an `entries` event, and a push's error answer may be the data of a `failure` event, whose `code` `SsePushError` exposes. Servers have to send `snapshot` instead of the first `entries` event. Servers can import the message types and `SseCodec`, which encodes and decodes these messages on the stream and in pushes and names the `client` parameter as `SseCodec.queryParams.client`, from `@goodstate/sse-connector/sse-codec`. Malformed events and pushes raise `SseMessageMalformedError`.
