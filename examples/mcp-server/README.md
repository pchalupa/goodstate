# example-mcp-server

[Model Context Protocol](https://modelcontextprotocol.io) (MCP) server that lets AI agents such as Claude Code read and edit the kanban board. It uses `@goodstate/mcp-server`, `@goodstate/store`, `@goodstate/sync-engine` and `@goodstate/sse-connector`.

The server is one more replica of the board. It serves the agent right away and syncs in the background with a `SyncEngine` over an `SseConnector`, so the agent sees an empty board until the first sync. Edits the agent makes while the sync server is down wait in memory and are sent once it's back.

The agent learns what boards and tickets are from the titles and descriptions in [`example-schema`](../schema).

## Running

Start the [`example-server`](../server) sync server and the board in [`example-react`](../react), where you can watch the edits arrive:

```sh
pnpm install
pnpm --filter example-react --filter example-server dev
```

The MCP client starts this server itself, so you don't have to. Claude Code finds its `dev` script in [`.mcp.json`](../../.mcp.json). Run `claude` in the workspace root, approve the `kanban` server and ask for an edit, such as:

> Add a board called Launch with three tickets for shipping a landing page, then move the first one to in progress.

Claude Desktop, Cursor and other clients may start the server from another folder, so give them absolute paths:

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

| Variable     | Default                      | Description            |
| ------------ | ---------------------------- | ---------------------- |
| `REMOTE_URL` | `http://localhost:3001/sync` | URL of the sync server |

To sync with the deployed server, set `REMOTE_URL` to `https://example-server.goodstate.dev/sync`. Claude Code passes its own environment to the server:

```sh
REMOTE_URL=https://example-server.goodstate.dev/sync claude
```

In other clients, add `"env": { "REMOTE_URL": "<url>" }` next to `args`.
