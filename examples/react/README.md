# example-react

Kanban board that works offline, syncs between tabs, and merges edits from other devices through a server. It uses `@goodstate/store`, `@goodstate/react` and three engines from `@goodstate/sync-engine`, over `IndexDbConnector` from `@goodstate/indexdb-connector`, `BroadcastConnector` from `@goodstate/broadcast-connector`, and `SseConnector` from `@goodstate/sse-connector`.

## Running

```sh
pnpm install
pnpm --filter example-react --filter example-server dev
```

This starts the board on http://localhost:3000 and the [`example-server`](../server) sync server on http://localhost:3001.

## Deployment

The board runs at https://example-react.goodstate.dev, a [Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) named after the package. The `goodstate-example-react` Worker is deployed by [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) with the root directory set to `examples/react` and the build command `pnpm build`. [`wrangler.jsonc`](wrangler.jsonc) serves `dist` as [static assets](https://developers.cloudflare.com/workers/static-assets/) with a single-page-application fallback. Requests to `/sync` run [`worker.ts`](worker.ts), which passes them to the [`example-server`](../server) Worker through a service binding, so the production build uses `/sync` on its own origin from [`.env.production`](.env.production). Each [Preview](https://developers.cloudflare.com/workers/previews/) runs at `<preview-name>.example-react.goodstate.dev`, where the preview name defaults to the branch. A service binding always calls the deployed Worker, so Previews of the board sync with the production server.

## Configuration

| Variable          | Default                      | Description            |
| ----------------- | ---------------------------- | ---------------------- |
| `VITE_REMOTE_URL` | `http://localhost:3001/sync` | URL of the sync server |
