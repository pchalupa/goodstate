# @goodstate/mcp-server

Let AI agents such as Claude Code read and edit a store over the [Model Context Protocol](https://modelcontextprotocol.io) (MCP).

**An agent can change everything in the store you serve.** Its edits sync to every replica. To limit it, [serve fewer roots](#limit-what-an-agent-can-edit).

## Installation

```sh
npm install @goodstate/mcp-server @goodstate/sse-connector @goodstate/sync-engine @goodstate/store @goodstate/schema
```

## Usage

Use the [store exported from `store.ts`](https://github.com/pchalupa/goodstate/tree/main/packages/store#usage) and the URL of [your sync server](https://github.com/pchalupa/goodstate/tree/main/packages/sse-connector#server-endpoints). Save this script as `mcp.ts`.

```ts
import { once } from "node:events";

import { McpServer } from "@goodstate/mcp-server";
import { SseConnector } from "@goodstate/sse-connector";
import { SyncEngine } from "@goodstate/sync-engine";

import { store } from "./store";

const sync = new SyncEngine(store, new SseConnector(new URL("https://example.com/sync")));

sync.onError((error) => console.error(error));
sync.onStateChange((state) => {
	if (state === "disconnected") setTimeout(() => sync.retry(), 5_000);
});
sync.connect();

const connection = new McpServer(store).serveStdio();

await Promise.race([once(process.stdin, "close"), once(process, "SIGINT"), once(process, "SIGTERM")]);

try {
	await sync.flush();
} finally {
	sync.dispose();
	await connection.close();
}
```

The script serves the agent right away, so the state is empty until the first sync. It runs until the client closes stdin or sends a signal, then sends the last edits.

**Log with `console.error`.** MCP messages use stdout, and other output there can break the connection.

## Connect a client

The client starts the script and talks to it over stdin and stdout, so both run on the same machine. In [Claude Code](https://code.claude.com/docs/en/mcp), save this as `.mcp.json` in your project. Claude Desktop and Cursor read the same `mcpServers` object from their own file.

```json
{
	"mcpServers": {
		"todos": {
			"command": "npx",
			"args": ["-y", "tsx", "--experimental-eventsource", "/path/to/mcp.ts"]
		}
	}
}
```

Use an absolute path. The SSE connector needs the flag in Node.js. Don't use `tsx watch`, because it reads stdin and the client never gets an answer.

Approve the server and ask for an edit, such as "Add a todo to buy milk". The todo appears in every synced app. [`examples/mcp-server`](https://github.com/pchalupa/goodstate/tree/main/examples/mcp-server) does the same for a kanban board.

## Describe your state

Agents only know what the schema tells them. Add titles and descriptions before you create the server.

```ts
const todo = object({
	id: string(),
	title: string().describe("What needs to be done."),
	due: string().describe("ISO 8601 date, empty without a deadline."),
}).entitle("todo");
```

Give array items an `id: string()`. Agents use it to check that they edit the right item, and new items get one.

## Limit what an agent can edit

Serve a store with only the roots an agent may use. The sync server keeps the others.

```ts
const { todos } = schema.properties;
const store = new Store(new Schema({ todos }));
```

There's no read-only mode. Your client decides whether it asks you before an edit.

## Tools

| Tool     | What it does                                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| `schema` | Returns the JSON Schema with your titles and descriptions.                                                        |
| `query`  | Returns what a [JSONPath](https://www.rfc-editor.org/rfc/rfc9535) expression matches, such as `$.todos[*].title`. |
| `mutate` | Applies a [JSON Patch](https://www.rfc-editor.org/rfc/rfc6902) as one change, or nothing if one operation fails.  |

`mutate` checks every value against the schema. It's stricter than JSON Patch, because replacing a whole item would drop other replicas' edits to it.

| Operation | Effect                                                                                                      |
| --------- | ----------------------------------------------------------------------------------------------------------- |
| `add`     | Inserts an array item and fills in defaults and a missing `id`. On a property it works like `replace`.      |
| `replace` | Writes a single value or an array of single values, never an object.                                        |
| `remove`  | Removes an array item, never a property.                                                                    |
| `move`    | Keeps the item and other replicas' edits to it inside one array. In another array it becomes a new item.    |
| `test`    | Stops the patch if a value differs. Agents test the `id` first, because an index can point at another item. |

`copy` isn't supported. Query results have no size limit, but the MCP SDK's client disconnects above about 5 MB.
