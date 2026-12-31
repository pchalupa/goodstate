# example-agent

AI agent that reviews ticket descriptions on the board. Assign a ticket to the "Description reviewer" user, and the agent comments with what the description is missing, then clears the assignee. It uses `@goodstate/store`, `@goodstate/sync-engine`, `@goodstate/sse-connector` and `@goodstate/queue`, and calls a model on [OpenRouter](https://openrouter.ai) through the AI SDK.

The agent connects with a `SyncEngine` over an `SseConnector` and waits for `ready()` before it writes, so it adds its user and its comments on top of the synced board. Its reviews run one after another in a `FifoQueue`, so a ticket isn't reviewed again while the model still works on it.

## Running

Start the [`example-server`](../server) sync server first, put your OpenRouter key in `.env.development.local`, then run:

```sh
pnpm install
pnpm --filter example-agent dev
```

## Configuration

| Variable              | Default                      | Description            |
| --------------------- | ---------------------------- | ---------------------- |
| `REMOTE_URL`          | `http://localhost:3001/sync` | URL of the sync server |
| `OPEN_ROUTER_API_KEY` | none                         | OpenRouter API key     |
| `LOG_LEVEL`           | `info`                       | Log level              |

To sync with the deployed server, set `REMOTE_URL` to `https://example-server.goodstate.dev/sync`.
