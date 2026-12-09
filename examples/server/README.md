# example-server

Sync server for the examples. It keeps one `Store` with the [`example-schema`](../schema) schema and serves it at `/sync` from two [Hono](https://hono.dev) routes behind `cors()`. `GET` streams the store's entries as server-sent events, and `POST` merges a pushed batch. [`src/server.ts`](src/server.ts) holds both routes, and they follow the [endpoints](../../packages/sse-connector#server-endpoints) of `@goodstate/sse-connector`. `example-react`, `example-astro`, `example-node` and `example-agent` connect to it with a `SyncEngine` over an `SseConnector`.

The server is a replica, not a relay. It merges what each client pushes into its own store and streams every change to every client, so a client that connects later gets the merged state.

## Running

```sh
pnpm install
pnpm --filter example-server dev
```

This starts the server on http://localhost:3001/sync. The local server keeps the store in memory, so it resets on restart.

## Deployment

The `goodstate-example-server` Vercel project deploys `api/sync.ts` with Root Directory set to `examples/server`. On Vercel the store lives in [Upstash Redis](https://upstash.com/docs/redis/overall/getstarted). [`src/vercel-server.ts`](src/vercel-server.ts) puts a `RedisConnector` from [`@goodstate/redis-connector`](../../packages/redis-connector) under a `SyncEngine`:

- It loads the stored state on the first request and writes every change back with compare-and-set. Each root is a field of one hash, next to a `<root>:version` field that counts its writes. When another instance wrote a root first, the connector merges the stored entry into the store and writes again.
- After each write, it publishes the root on a Redis pub/sub channel of the same name, so the other instances merge it without writing it again.
- Every request reconnects the engine if it disconnected and waits for the stored state to finish loading before it's served. While Redis refuses the subscription, requests get a 500.
- Streams end after 55 seconds (`maxStreamDuration`), under the function's 60-second `maxDuration`, and clients reconnect by themselves.

Production uses the `goodstate-example-v2` key and channel, and every preview deployment shares `goodstate-example-v2-preview`. The `v2` keys are new because the server stores entries with versions, which the old per-root values don't have. The old `goodstate-example` and `goodstate-example-preview` keys are left as they are.

## Configuration

| Variable                   | Default | Description                        |
| -------------------------- | ------- | ---------------------------------- |
| `PORT`                     | `3001`  | Port the local server uses         |
| `LOG_LEVEL`                | `info`  | Log level                          |
| `UPSTASH_REDIS_REST_URL`   | none    | Upstash REST URL, on Vercel only   |
| `UPSTASH_REDIS_REST_TOKEN` | none    | Upstash REST token, on Vercel only |
