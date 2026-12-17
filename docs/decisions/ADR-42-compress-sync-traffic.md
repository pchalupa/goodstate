---
author: Petr Chalupa
date: 2026-12-12
---

# ADR-42: Compress sync traffic

## Context

[`@goodstate/sse-connector`](../../packages/sse-connector) moves encoded entries as JSON. They are large for two reasons. Every value carries its key, its kind and a timestamp of about 70 characters, so the encoded state is about 8x the plain state. Every change also sends the whole root it touched, so editing one ticket title sends every board and ticket, both on the stream and in the push. A client also pushes its full state each time it connects.

We measured this on 2026-12-12 with Node 26.11 on an Apple-silicon Mac. We used ticket boards built through several `Store` replicas. With 3 boards of 100 tickets, the encoded state is 564 KB and so is every event after a change. The data repeats itself heavily, so it compresses well.

The stream and the pushes are different problems. The stream is one long [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events) response. HTTP [`Content-Encoding`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Encoding) on it needs no client code, because browsers, Node and the system HTTP stacks under React Native decode it themselves. Clients only ask for brotli over HTTPS, though. A push is a `fetch` body, which no client compresses by itself. [`CompressionStream`](https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream) exists in browsers and Node but not in React Native's Hermes engine. `@goodstate/sse-connector` is built for `platform: "neutral"`, so it can't import [`node:zlib`](https://nodejs.org/api/zlib.html).

## Decision

We will compress the stream on the server and leave it to the server. The example server in [`examples/server`](../../examples/server) picks brotli at quality 4 when `Accept-Encoding` allows it, and gzip at level 6 otherwise. It keeps one `node:zlib` compressor per response and flushes it after every chunk, so each event leaves at once. Because one compressor sees every event, a later event refers back to earlier ones. The code is in [`examples/server/src/event-stream-compression.ts`](../../examples/server/src/event-stream-compression.ts). The connector's README tells other servers to flush after every event in the same way.

We will make gzip part of the push protocol. `SseConnector` gzips every push with `CompressionStream` and sends it with `Content-Encoding: gzip`. There's no option to turn it off and no fallback: a server that rejects the body gets the error reported like any failed push. Where `CompressionStream` is missing, as in React Native, the connector sends plain JSON, so a server has to accept both. The example server gunzips pushes up to 32 MiB in [`examples/server/src/push-body.ts`](../../examples/server/src/push-body.ts). It answers `413` above that, `400` for a corrupt body and `415` for any other encoding.

Gzipping and gunzipping text lives in [`@goodstate/compression`](../../packages/compression), so WebSocket, WebRTC and other network connectors can reuse it. It compresses each message on its own with `CompressionStream` and `DecompressionStream`, has no dependencies, not even on the sync engine, and runs in browsers, Node and other JavaScript runtimes. `decompress` takes a required `maxBytes` and stops reading once the data passes it. Callers turn entries into JSON and back themselves, and check that they got entries. The connector and the example server both use it. Setting `Content-Encoding` stays in the connector and the stream compressor stays in the example server, because both are specific to HTTP.

## Alternatives considered

**Web `CompressionStream` or Hono's [`compress`](https://hono.dev/docs/middleware/builtin/compress) for the stream.** Both are portable across runtimes. They lost because neither can flush. When we piped the stream through `CompressionStream("gzip")`, the first event never reached the client: 17.8 KB of it waited in the compressor's buffer. Hono's `compress` skips `text/event-stream` for this reason.

**zstd for the stream.** It compressed and decompressed fastest. At level 3, its 2 MiB window is smaller than an event of 5 boards with 400 tickets each (3.7 MB). It then saw no earlier event and reached 14x, where brotli reached 86x. A larger level costs more memory on the server and on every client. Browsers also added zstd later than brotli, so fewer clients accept it.

**Compress each event once and send the bytes to every client.** It costs one compression per change instead of one per open stream. It lost because each event then compresses alone, at about 10x instead of 95x to 466x. The output also isn't one valid stream unless every event ends with a full flush, which resets the compressor's memory.

**Send only the changed entities instead of whole roots.** It would cut both the bytes and the work clients do to parse and merge them. It lost for now because it changes the protocol and how the store reports changes. Compression needs neither. We leave it open.

**Keep compression memory across messages in `@goodstate/compression`.** It would bring the 100x+ gain to every long-lived channel, not just the SSE stream. It lost because `CompressionStream` can't flush, so it would need a third-party compression library, and both peers would have to keep their state in step over ordered, reliable delivery. WebRTC channels don't always deliver in order, and WebSockets already get it from `permessage-deflate`.

**Gzip pushes only when the app opts in.** No server would ever see a gzip push it can't read. It lost because most apps would never turn it on and keep sending uncompressed pushes.

**Fall back to plain JSON when the server answers `400` or `415`.** Older servers would keep working. It lost because every connection to such a server pays a rejected request first, the connector has to remember which servers can't decode gzip, and a server that ignores `Content-Encoding` and reads garbage isn't caught by it anyway. Making gzip part of the protocol is simpler, and the example server already decodes it.

## Consequences

Traffic drops a lot. In our measurements, a 564 KB event compressed alone becomes 59 KB with gzip and 51 KB with brotli. With one compressor per stream, later events average 6 KB with gzip and 1.2 KB with brotli. End to end, 200 tickets with a snapshot and 20 edits took 11.6 MB without compression, 735 KB with gzip and 34 KB with brotli. Delivery latency stayed at about 8 ms. Ten gzipped pushes took 271 KB instead of 4.1 MB.

The server pays per open stream. Each one holds its own compressor: about 0.5 MB for gzip and 2.5 MB for brotli. Every change is compressed once per open stream, which took 0.5 to 1 ms for a 556 KB event. A server with thousands of streams has to plan for that memory and CPU.

The stream code depends on `node:zlib` and its flush. A server on another runtime, such as Bun, Deno or Cloudflare Workers, needs its own way to flush after every event. We haven't checked whether Vercel's edge buffers or compresses `text/event-stream` again. React Native clients haven't been tested on a device. Android's default HTTP client decodes gzip but not brotli, and it only asks for gzip.

Servers that don't decode gzip pushes break, so `@goodstate/sse-connector` ships this as a major release. Such a server has to decode `Content-Encoding: gzip` before its clients upgrade, for example with `decompress` from `@goodstate/compression` as the example server does.

Clients still parse and merge the whole root on every change, so their CPU and memory don't go down. Sending only changed entities is the follow-up for that.
