---
"@goodstate/mcp-server": minor
---

New package: an MCP server that lets AI agents query and change a store.

```ts
const server = new StoreMcpServer(store, { name: "kanban", version: "1.0.0" });

server.serveStdio();
```
