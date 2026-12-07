import { SseConnector } from "@goodstate/sse-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { schema } from "example-schema";

const status = document.getElementById("status");
const boards = document.getElementById("boards");

if (!status || !boards) throw new Error("The page is missing #status or #boards");

const store = new Store(schema);
const remote = new SyncEngine(store, new SseConnector(new URL(import.meta.env.PUBLIC_REMOTE_URL, location.origin)));

remote.connect();

try {
	await remote.ready({ signal: AbortSignal.timeout(5_000) });

	for (const board of store.query((state) => state.boards)) {
		const item = document.createElement("li");

		item.textContent = `${board.name} (${board.tickets.length} tickets)`;
		boards.append(item);
	}

	status.textContent = "Synced";
} catch (error) {
	remote.dispose();
	status.textContent = "Sync failed";

	if (error instanceof Error) status.textContent += `: ${error.message}`;
}
