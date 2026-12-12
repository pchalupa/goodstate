# example-node

Node.js script that watches this repository for `TODO` comments and adds them to the board as tickets. It uses `@goodstate/store`, `@goodstate/sync-engine` and `@goodstate/sse-connector`.

The script connects with a `SyncEngine` over an `SseConnector` and waits for `ready()` before it starts watching, so the tickets it adds build on the synced board. It exits when it can't reach the server at start, and retries every 5 seconds if the connection gives up later.

## Running

Start the [`example-server`](../server) sync server first, then run:

```sh
pnpm install
pnpm --filter example-node dev
```

## Configuration

| Variable     | Default                      | Description            |
| ------------ | ---------------------------- | ---------------------- |
| `REMOTE_URL` | `http://localhost:3001/sync` | URL of the sync server |
| `LOG_LEVEL`  | `info`                       | Log level              |

To sync with the deployed server, set `REMOTE_URL` to `https://example-server.goodstate.dev/sync`.
