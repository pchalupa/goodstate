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

We will leave the stream to Cloudflare. The example server in [`examples/server`](../../examples/server) only runs as a Cloudflare Worker, and Cloudflare compresses responses at its edge with the encodings each client accepts. It doesn't compress `text/event-stream` by default, so the server's zone has a [Compression Rule](https://developers.cloudflare.com/rules/compression-rules/) that turns on Brotli and Gzip for that content type. The server itself sends the stream as plain text. The connector's README tells servers that compress the stream themselves to flush after every event.

We will make gzip part of the push protocol. `SseConnector` gzips every push with `CompressionStream` and sends it with `Content-Encoding: gzip`. There's no option to turn it off and no fallback: a server that rejects the body gets the error reported like any failed push. Where `CompressionStream` is missing, as in React Native, the connector sends plain JSON, so a server has to accept both. The example server gunzips pushes up to 32 MiB with `node:zlib` in the same file, and reads any other push as plain JSON. It answers `413` above 32 MiB and `400` for a body that isn't JSON entries.

Each side keeps its own few lines of compression code. The connector gzips with `CompressionStream` inside `send`. The example server gunzips with `zlib.gunzip` from `node:zlib` and its `maxOutputLength`, which also works in the Worker.

## Alternatives considered

**Compress the stream in the server with `node:zlib`.** The server picked brotli at quality 4 or gzip at level 6 from `Accept-Encoding`, kept one compressor per stream and flushed it after every event, so a later event referred back to earlier ones. It lost because the Worker is the only deployment target, and there it can't work. Cloudflare replaces the client's `Accept-Encoding` with `br, gzip` before the Worker sees it, so the server picked brotli for every client. Cloudflare then compressed the response again to match the `Content-Encoding` the Worker set, so clients got brotli inside brotli and read no events. Sending the body with `encodeBody: "manual"` would stop the second pass, but the server still couldn't tell which encodings a client accepts, and Android's default HTTP client only accepts gzip.

**Web `CompressionStream` or Hono's [`compress`](https://hono.dev/docs/middleware/builtin/compress) for the stream.** Both are portable across runtimes. They lost because neither can flush. When we piped the stream through `CompressionStream("gzip")`, the first event never reached the client: 17.8 KB of it waited in the compressor's buffer. Hono's `compress` skips `text/event-stream` for this reason.

**zstd for the stream.** It compressed and decompressed fastest. At level 3, its 2 MiB window is smaller than an event of 5 boards with 400 tickets each (3.7 MB). It then saw no earlier event and reached 14x, where brotli reached 86x. A larger level costs more memory on the server and on every client. Browsers also added zstd later than brotli, so fewer clients accept it.

**Compress each event once and send the bytes to every client.** It costs one compression per change instead of one per open stream. It lost because each event then compresses alone, at about 10x instead of 95x to 466x. The output also isn't one valid stream unless every event ends with a full flush, which resets the compressor's memory.

**Send only the changed entities instead of whole roots.** It would cut both the bytes and the work clients do to parse and merge them. It lost for now because it changes the protocol and how the store reports changes. Compression needs neither. We leave it open.

**A shared `@goodstate/compression` package.** It would give WebSocket, WebRTC and other network connectors one portable `compress` and a `decompress` with a size cap for servers that don't run on Node. It lost because only one connector and one server use it today, and a portable `decompress` that stops at the cap needs about 90 lines and four error classes, where `node:zlib` takes one option. We can extract it when a second connector needs it.

**Keep compression memory across messages in a shared package.** It would bring the 100x+ gain to every long-lived channel, not just the SSE stream. It lost because `CompressionStream` can't flush, so it would need a third-party compression library, and both peers would have to keep their state in step over ordered, reliable delivery. WebRTC channels don't always deliver in order, and WebSockets already get it from `permessage-deflate`.

**Gzip pushes only when the app opts in.** No server would ever see a gzip push it can't read. It lost because most apps would never turn it on and keep sending uncompressed pushes.

**Fall back to plain JSON when the server answers `400` or `415`.** Older servers would keep working. It lost because every connection to such a server pays a rejected request first, the connector has to remember which servers can't decode gzip, and a server that ignores `Content-Encoding` and reads garbage isn't caught by it anyway. Making gzip part of the protocol is simpler, and the example server already decodes it.

## Consequences

Pushes drop a lot: ten gzipped pushes took 271 KB instead of 4.1 MB. For the stream, our `node:zlib` measurements show what's possible. A 564 KB event compressed alone becomes 59 KB with gzip and 51 KB with brotli. With one compressor per stream, later events average 6 KB with gzip and 1.2 KB with brotli. End to end, 200 tickets with a snapshot and 20 edits took 11.6 MB without compression, 735 KB with gzip and 34 KB with brotli. We haven't measured what Cloudflare's compression reaches.

The server doesn't pay for compressing the stream. With `node:zlib`, each open stream held a compressor of about 0.5 MB for gzip and 2.5 MB for brotli, and every change was compressed once per open stream. Cloudflare now does that work at its edge.

The stream is only compressed while the Compression Rule exists. `wrangler dev` and the local Node server send it uncompressed. Cloudflare's docs don't say whether its compression flushes after every event, and community reports say it can hold server-sent events back until about 100 KB has built up. If events arrive late on a preview deployment, we'll remove the rule and send the stream uncompressed. React Native clients haven't been tested on a device. Android's default HTTP client decodes gzip but not brotli, and it only asks for gzip.

Servers that don't decode gzip pushes break, so `@goodstate/sse-connector` ships this as a major release. Such a server has to decode `Content-Encoding: gzip` before its clients upgrade, for example with `zlib.gunzip` from `node:zlib` as the example server does.

Clients still parse and merge the whole root on every change, so their CPU and memory don't go down. Sending only changed entities is the follow-up for that.
