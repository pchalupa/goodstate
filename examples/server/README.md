# example-server

Sync the [example boards](../schema) at `/sync`. The local server keeps one store in memory and starts empty after a restart.

## Run locally

From the repository root with Node.js 24+ and pnpm 12.31.0, run the server on its own.

```sh
pnpm install
pnpm --filter example-server dev
```

Look for `Serving http://localhost:3001/sync`. To start the board and server together, use the [React instructions](../react#run-locally).

| Variable    | Default |
| ----------- | ------- |
| `PORT`      | `3001`  |
| `LOG_LEVEL` | `info`  |

## Sync routes

[The Hono server](src/server.ts) implements the [SSE connector protocol](../../packages/sse-connector#server-endpoints) with CORS enabled. Each new client receives the merged state.

| Route        | Behavior                                                                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /sync`  | Stream a snapshot, then changes from other clients. Flush each event even when using gzip.                                                          |
| `POST /sync` | Merge plain or gzipped JSON. Return `204` on success, `400` for malformed entries, `413` for gzip output over 32 MiB or `503` if persistence fails. |

## Where data lives

| Server         | Endpoint                                                   | Storage                             |
| -------------- | ---------------------------------------------------------- | ----------------------------------- |
| Local          | `http://localhost:3001/sync`                               | In memory                           |
| Server preview | `https://<preview-name>.example-server.goodstate.dev/sync` | Isolated Durable Object per preview |
| Production     | https://example-server.goodstate.dev/sync                  | Shared Durable Object               |

[React previews](../react#where-edits-go) use the production server. Only a **server preview** gets separate storage.

## Deployment

Workers Builds runs `npx wrangler deploy` on `main` and `npx wrangler preview` on other branches from `examples/server`. See [bindings and preview settings](wrangler.jsonc).

- [The Worker](src/worker.ts) routes all clients to one `StoreObject`. Its [connector](../../packages/durable-object-connector) loads one key per root and flushes before acknowledging a push.
- Open streams keep the object active and billable. Clients reconnect after a restart.
- Cloudflare advertises gzip to the Worker. Keep `encodeBody: "manual"` so Cloudflare passes the compressed stream through without compressing it again.
