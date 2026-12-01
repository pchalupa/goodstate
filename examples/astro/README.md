# example-astro

Astro page that lists the boards from the sync server. It has no UI framework, so its script waits for `SseSync.ready()` before it renders the synced state once. It uses `@goodstate/store` and `@goodstate/sse-sync`.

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
