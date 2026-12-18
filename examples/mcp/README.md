# example-mcp

MCP server that lets AI agents query and change the kanban board. It uses `@goodstate/mcp-server` and `@goodstate/sse-connector`.

The server keeps its own replica of the board in sync with [`example-server`](../server) and exposes it through a `query` and a `mutate` tool, plus the `goodstate://schema` and `goodstate://state` resources. Changes an agent makes reach the browser in [`example-react`](../react) without a reload.

## Running

Start the [`example-server`](../server) sync server first, then run:

```sh
pnpm install
pnpm --filter example-mcp start
```

By default the server speaks MCP over stdio. Set `MCP_TRANSPORT=http` to serve it at `http://127.0.0.1:3002/mcp` instead. The HTTP endpoint only accepts localhost `Host` and `Origin` headers and has no auth, so keep it on localhost.

### Claude Code

```sh
claude mcp add goodstate-kanban -- pnpm --dir <path-to-this-repository> --filter example-mcp start
```

### OpenCode

Add a local server to `opencode.json`. Over stdio, OpenCode also gets notified when the board changes:

```json
{
	"$schema": "https://opencode.ai/config.json",
	"mcp": {
		"goodstate-kanban": {
			"type": "local",
			"command": ["pnpm", "--dir", "<path-to-this-repository>", "--filter", "example-mcp", "start"]
		}
	}
}
```

## Configuration

| Variable        | Default                      | Description                  |
| --------------- | ---------------------------- | ---------------------------- |
| `REMOTE_URL`    | `http://localhost:3001/sync` | URL of the sync server       |
| `MCP_TRANSPORT` | `stdio`                      | `stdio` or `http`            |
| `PORT`          | `3002`                       | Port of the HTTP transport   |
| `LOG_LEVEL`     | `info`                       | Log level, written to stderr |
