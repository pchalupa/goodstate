import { SseConnector } from "@goodstate/sse-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { schema } from "example-schema";

/** Store of the example schema, synced with example-server over server-sent events. */
export const store = new Store(schema);

const sync = new SyncEngine(
	store,
	new SseConnector(new URL(process.env.EXPO_PUBLIC_REMOTE_URL ?? "http://localhost:3001/sync")),
);

sync.onError((error) => console.error(error));
sync.onStateChange((state) => {
	if (state === "disconnected") setTimeout(() => sync.retry(), 5_000);
});

sync.connect();
