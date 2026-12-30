import { McpServer } from "@goodstate/mcp-server";
import { SseConnector } from "@goodstate/sse-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { schema } from "example-schema";

const store = new Store(schema);
const sync = new SyncEngine(store, new SseConnector(new URL(process.env.REMOTE_URL ?? "http://localhost:3001/sync")));

new McpServer(store).serveStdio();

sync.onError((error) => console.error("Sync failed", error));
sync.onStateChange((state) => {
	if (state === "disconnected") setTimeout(() => sync.retry(), 5_000);
});

sync.connect();
await sync.ready();

process.stdin.once("close", async () => {
	try {
		await sync.flush();
	} finally {
		sync.dispose();
	}
});
