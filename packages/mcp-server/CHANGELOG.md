# @goodstate/mcp-server

## 16.0.0

### Minor Changes

- 3eaa37a: Adds `@goodstate/mcp-server`, whose `McpServer` class serves a store to AI agents over the Model Context Protocol, so an MCP client such as Claude Code, Claude Desktop or Cursor can read and edit the state as one more replica.

  ```ts
  import { McpServer } from "@goodstate/mcp-server";

  new McpServer(store).serveStdio();
  ```

  `serveStdio()` serves one client over the standard input and output of the process, which is how MCP clients run a local server. The client gets three tools:

  - `schema` returns the store's schema as JSON Schema, with the titles and descriptions from `.entitle()` and `.describe()`.
  - `query` takes a JSONPath expression (RFC 9535), such as `$.boards[?@.id == 'b1'].tickets[*].title`, and returns every match with its JSON Pointer.
  - `mutate` takes a JSON Patch document (RFC 6902) and applies it as one change, or nothing when an operation fails. Paths name array elements by index, so a patch can start with a `test` of a row's `id`. Every value is checked against the schema, and `add` fills defaults and a missing `id`.

  An agent's edit goes through `store.mutate`, so sync engines send it to the other replicas and it merges with their edits.

### Patch Changes

- Updated dependencies [3eaa37a]
- Updated dependencies [3eaa37a]
- Updated dependencies [fceb0c2]
- Updated dependencies [3e9441d]
  - @goodstate/guards@16.0.0
  - @goodstate/id@16.0.0
  - @goodstate/schema@16.0.0
