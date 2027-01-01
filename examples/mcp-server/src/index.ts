import { once } from "node:events";

import { McpServer } from "@goodstate/mcp-server";
import { SseConnector } from "@goodstate/sse-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { schema } from "example-schema";

const store = new Store(schema);
const sync = new SyncEngine(store, new SseConnector(new URL(process.env.REMOTE_URL ?? "http://localhost:3001/sync")));
const connection = new McpServer(store).serveStdio();

sync.onError((error) => console.error("Sync failed", error));
sync.onStateChange((state) => {
	if (state === "disconnected") setTimeout(() => sync.retry(), 5_000);
});

sync.connect();

await Promise.race([once(process.stdin, "close"), once(process, "SIGINT"), once(process, "SIGTERM")]);

try {
	await sync.flush();
} finally {
	sync.dispose();
	await connection.close();
}
