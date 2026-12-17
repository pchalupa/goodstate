# example-server

Sync server for the examples. It keeps one `Store` with the [`example-schema`](../schema) schema and serves it at `/sync` from two [Hono](https://hono.dev) routes behind `cors()`. `GET` streams the store's entries as server-sent events, and `POST` merges a pushed batch. [`src/server.ts`](src/server.ts) holds both routes, and they follow the [endpoints](../../packages/sse-connector#server-endpoints) of `@goodstate/sse-connector`. `example-react`, `example-astro`, `example-node` and `example-agent` connect to it with a `SyncEngine` over an `SseConnector`.

The server sends the stream uncompressed and leaves compression to Cloudflare, as [Deployment](#deployment) describes. `POST` accepts `Content-Encoding: gzip`, answers `413` when a gzipped push decodes to more than 32 MiB, and `400` when the body isn't JSON entries.

The server is a replica, not a relay. It merges what each client pushes into its own store and streams every change to every client, so a client that connects later gets the merged state.

## Running

```sh
pnpm install
pnpm --filter example-server dev
```

This starts the server on http://localhost:3001/sync. The local server keeps the store in memory, so it resets on restart.

## Deployment

The server runs at https://example-server.goodstate.dev/sync, a [Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) named after the package. The `goodstate-example-server` Worker is deployed by [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) with the root directory set to `examples/server`. Every push to `main` runs `npx wrangler deploy`, and other branches run `npx wrangler preview`. Each [Preview](https://developers.cloudflare.com/workers/previews/) runs at `<preview-name>.example-server.goodstate.dev/sync`, where the preview name defaults to the branch, and gets its own Durable Object storage from the `previews` block, so previews never touch the production store. [`wrangler.jsonc`](wrangler.jsonc) points at [`src/worker.ts`](src/worker.ts):

- The Worker sends every request to one [Durable Object](https://developers.cloudflare.com/durable-objects/), `StoreObject`, so all clients share one store and no pub/sub between instances is needed.
- `StoreObject` puts a `DurableObjectConnector` from [`@goodstate/durable-object-connector`](../../packages/durable-object-connector) under a `SyncEngine`. It loads the stored state on the first request and writes every change to the object's storage, one key per root.
- A push is answered once its change is stored. When the storage fails, it's answered with 503, so the client sends it again.
- Streams stay open until the client disconnects. While any stream is open, `StoreObject` stays active and is billed for that time. Clients reconnect by themselves when Cloudflare restarts the object.
- Cloudflare compresses the stream at its edge, but skips `text/event-stream` unless the zone has a [Compression Rule](https://developers.cloudflare.com/rules/compression-rules/). Create one under **Rules** > **Overview** > **Create rule** > **Compression Rule** with the expression `http.response.content_type.media_type eq "text/event-stream"` and **Enable Brotli and Gzip compression**, then check that events still arrive at once. `wrangler dev` doesn't compress.
- `src/worker.ts` uses the types from [`@cloudflare/workers-types`](https://www.npmjs.com/package/@cloudflare/workers-types). Its `Env` mirrors the bindings in `wrangler.jsonc`.

## Configuration

| Variable    | Default | Description                |
| ----------- | ------- | -------------------------- |
| `PORT`      | `3001`  | Port the local server uses |
| `LOG_LEVEL` | `info`  | Log level                  |
