# example-astro

Astro page that lists the boards from the sync server. It has no UI framework, so its script waits for `ready()` on a `SyncEngine` over an `SseConnector` before it renders the synced state once. It uses `@goodstate/store`, `@goodstate/sync-engine` and `@goodstate/sse-connector`.

## Running

```sh
pnpm install
pnpm --filter example-astro --filter example-server dev
```

This starts the page on http://localhost:3002 and the [`example-server`](../server) sync server on http://localhost:3001.

## Configuration

| Variable            | Default                      | Description            |
| ------------------- | ---------------------------- | ---------------------- |
| `PUBLIC_REMOTE_URL` | `http://localhost:3001/sync` | URL of the sync server |

To sync with the deployed server, set `PUBLIC_REMOTE_URL` to `https://example-server.goodstate.dev/sync`.
