# example-mcp-server

Let Claude Code or another MCP client read and edit the kanban board.

## Run locally

Start the [React board and sync server](../react#run-locally) and sign up. In a second terminal at the repository root, start [Claude Code](https://code.claude.com/docs/en/overview).

```sh
claude
```

Approve the `kanban` server from [`.mcp.json`](../../.mcp.json) and ask for an edit.

> Add a board called Launch with three tickets for shipping a landing page, then move the first one to in progress.

Watch the board appear at [localhost:3000](http://localhost:3000).

Claude Code starts [the server](src/index.ts) itself. The agent sees an empty board until the first sync. Edits wait in memory while the sync server is down, and are lost if the session ends before it's back.

The agent learns what boards and tickets are from the titles and descriptions in the [shared schema](../schema/src/index.ts).

## Other clients

Claude Desktop and Cursor can start the server from another folder, so give them absolute paths.

```json
{
	"mcpServers": {
		"kanban": {
			"command": "/path/to/goodstate/examples/mcp-server/node_modules/.bin/tsx",
			"args": ["--experimental-eventsource", "/path/to/goodstate/examples/mcp-server/src/index.ts"]
		}
	}
}
```

## Configuration

| Variable     | Default                      | Purpose                                                              |
| ------------ | ---------------------------- | -------------------------------------------------------------------- |
| `REMOTE_URL` | `http://localhost:3001/sync` | Use `https://example-server.goodstate.dev/sync` for the shared board |

Everyone can see what the agent does on the shared board. Claude Code passes its own environment to the server.

```sh
REMOTE_URL=https://example-server.goodstate.dev/sync claude
```

In other clients, add `"env": { "REMOTE_URL": "<url>" }` next to `args`.
