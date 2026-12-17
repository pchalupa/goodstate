---
"@goodstate/sse-connector": major
---

`SseConnector` now gzips each push and sends it with `Content-Encoding: gzip`, or plain JSON where `CompressionStream` is missing. Servers have to accept both. Decode gzip pushes before upgrading clients, for example with `zlib.gunzip` from `node:zlib`.
