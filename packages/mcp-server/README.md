# @goodstate/mcp-server

[Model Context Protocol](https://modelcontextprotocol.io) server that lets AI agents read and edit a store.

An MCP client such as Claude Code, Claude Desktop or Cursor starts the server and gets three tools: `schema`, `query` and `mutate`. An edit an agent makes is a change like any other. Sync engines send it to the other replicas, and it merges with their edits.

## Installation

```sh
npm install @goodstate/mcp-server @goodstate/store
```

## Usage

The server is a script that the MCP client starts. It creates a store, syncs it, and serves it over the standard input and output of the process:

```ts
import { once } from "node:events";

import { McpServer } from "@goodstate/mcp-server";
import { SseConnector } from "@goodstate/sse-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";

import { schema } from "./schema";

const store = new Store(schema);
const sync = new SyncEngine(store, new SseConnector(new URL("https://example.com/sync")));

sync.onError((error) => console.error(error));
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

The script is a replica like any other. It serves the agent right away, so the state holds the schema's defaults until the first sync. It syncs through [`@goodstate/sse-connector`](https://github.com/pchalupa/goodstate/tree/main/packages/sse-connector) here, and any other connector works the same way. In Node, run it with `--experimental-eventsource`, which that connector needs. [`examples/mcp-server`](https://github.com/pchalupa/goodstate/tree/main/examples/mcp-server) is such a script for a kanban board.

Serving over the standard input and output has four rules:

- **Log to the standard error.** The standard output belongs to the protocol, so anything else written there, such as a `console.log`, corrupts the messages. `console.error` is safe.
- **End the script when the client does.** Some clients close the standard input. Claude Code sends `SIGINT` instead and kills the process half a second later. A connected sync engine keeps the process alive, so the script waits for either, sends the last edit, then disposes the engine and closes the connection.
- **Don't start it with a watcher.** `tsx watch` reads the standard input itself, so the client never gets an answer.
- **Run it where a process has a standard input**, such as Node. `serveStdio` throws in a Worker or a browser.

`serveStdio` returns the connection, and `connection.close()` ends it from the script's side.

### Connecting a client

Claude Code, Claude Desktop and Cursor read their servers from an `mcpServers` object in a JSON file. Add the command that starts the script, with an absolute path, because the client chooses the working directory:

```json
{
	"mcpServers": {
		"kanban": {
			"command": "node",
			"args": ["--experimental-eventsource", "/path/to/mcp.js"]
		}
	}
}
```

The client's documentation says where that file lives.

## Tools

An agent never reads this page. It sees the tools: their names, their descriptions, their inputs and what they return. So label the schema with `.entitle()` and `.describe()`, because the `schema` tool passes those labels on.

| Tool     | Input                                                           | Does                                                                         |
| -------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `schema` | none                                                            | Returns the store's schema as JSON Schema, with its titles and descriptions. |
| `query`  | a [JSONPath](https://www.rfc-editor.org/rfc/rfc9535) expression | Returns every match with its JSON Pointer.                                   |
| `mutate` | a [JSON Patch](https://www.rfc-editor.org/rfc/rfc6902) document | Applies the operations as one change.                                        |

### `query`

`query` takes one input, `jsonpath`, and evaluates it as RFC 9535 defines:

| Expression                                             | Reads                                         |
| ------------------------------------------------------ | --------------------------------------------- |
| `$.boards[*].name`                                     | The name of every board.                      |
| `$.boards[?@.id == 'b1'].tickets[?@.status == 'done']` | The done tickets of one board.                |
| `$.boards[0].tickets[0:20]['id', 'title']`             | The `id` and `title` of the first 20 tickets. |
| `$.boards[*].tickets[?search(@.title, '[Rr]efund')]`   | The tickets with "refund" in the title.       |
| `$.boards[*].tickets[?@.labels[?@ == 'urgent']]`       | The tickets with the label "urgent".          |

The pattern of `search` and `match` is an [I-Regexp](https://www.rfc-editor.org/rfc/rfc9485), which is case-sensitive and has no flags such as `(?i)`. A pattern they can't use is an error. The RFC lets it match nothing, but an agent would take the empty list for an answer.

The result has one node per match. `path` is the match's [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901), ready for `mutate`:

```json
{
	"nodes": [
		{ "path": "/boards/0/name", "value": "Roadmap" },
		{ "path": "/boards/1/name", "value": "Backlog" }
	]
}
```

An expression that matches nothing returns an empty list. A result has no size limit: `$` returns the whole state. The tool's description asks the agent to read only what it needs. A result over about 5 MB is too much for the stdio client of the MCP SDK, which closes the connection.

### `mutate`

`mutate` takes one input, `patch`, a list of JSON Patch operations. They run in order as one change: all of them, or none when one fails.

```json
{
	"patch": [
		{ "op": "test", "path": "/boards/0/id", "value": "b1" },
		{ "op": "test", "path": "/boards/0/tickets/3/id", "value": "t42" },
		{ "op": "replace", "path": "/boards/0/tickets/3/status", "value": "done" },
		{ "op": "add", "path": "/boards/0/tickets/-", "value": { "title": "Write the docs" } }
	]
}
```

A path is a JSON Pointer. A property is named by its name and an array element by its index, and `-` is the position after the last element. An index can point at another element once anyone edits the array, another replica included. That is what the two `test` operations at the top are for, one for every array element the paths pass through. When board 0 is no longer `b1`, or its ticket 3 is no longer `t42`, the whole patch fails and nothing is edited.

| Operation | Effect                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------- |
| `add`     | Inserts `value` as a new element at an array index or at `-`. On a property it acts as `replace`. |
| `replace` | Writes a scalar or an array of scalars.                                                           |
| `remove`  | Removes an array element.                                                                         |
| `move`    | Moves the array element at `from` to `path`.                                                      |
| `test`    | Fails the patch unless the value at `path` equals `value`.                                        |

The RFC's `copy` is left out. An agent reads the value with `query` and adds it with `add`.

The tool is stricter than the RFC where a patch would otherwise undo what other replicas do:

- `replace` never takes an object or an array of objects. Change an object one property at a time, and an array of objects with `add`, `remove` and `move`.
- `remove` takes an array element. A property can't be removed.
- `move` inside one array keeps the row, so another replica's edit to it survives. A move to another array makes a new row.
- A new row can't take an `id` its array already has. Rows inside one new value aren't compared with each other, and `replace` writes an `id` without this check.

`add` fills the properties a new row leaves out with their defaults, and gives it an `id` when it has none. Every value is checked against the schema, and a rejected call names the operation that failed and says what is allowed there. The one exception is a `path` or `from` without its leading slash, such as `boards/0`. That error says what is wrong, but not in which operation.

The result lists each operation with the path its target has right after it. An added element comes back as `value`, which is where the agent finds a generated `id`:

```json
{
	"operations": [
		{ "op": "test", "path": "/boards/0/id" },
		{ "op": "test", "path": "/boards/0/tickets/3/id" },
		{ "op": "replace", "path": "/boards/0/tickets/3/status" },
		{ "op": "add", "path": "/boards/0/tickets/4", "value": { "id": "8a6f0c1e-…", "title": "Write the docs", … } }
	]
}
```
