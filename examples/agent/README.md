# example-agent

Assign a ticket to **Description reviewer** to get a comment about missing details.

## Run locally

The agent sends assigned ticket descriptions to an OpenRouter model. It can also [read referenced project files](src/agents/description-reviewer.ts) and send their contents to the model. Use a board and repository you can share.

1. Start the [React board and sync server](../react#run-locally).
2. Set `OPEN_ROUTER_API_KEY` in `examples/agent/.env.development.local`. Git ignores this file.
3. In a second terminal at the repository root, start the agent.

```sh
pnpm --filter example-agent dev
```

Open [the board](http://localhost:3000) and assign a ticket to **Description reviewer**. After a successful review, the agent adds a comment and clears the assignee.

## Configuration

| Variable              | Default                      | Purpose                                                              |
| --------------------- | ---------------------------- | -------------------------------------------------------------------- |
| `OPEN_ROUTER_API_KEY` | Required                     | [OpenRouter](https://openrouter.ai) API key                          |
| `REMOTE_URL`          | `http://localhost:3001/sync` | Use `https://example-server.goodstate.dev/sync` for the shared board |
| `LOG_LEVEL`           | `info`                       | Log verbosity                                                        |

[The agent](src/index.ts) waits for the initial sync before registering its user. A [FIFO queue](../../packages/queue) runs one review at a time.
