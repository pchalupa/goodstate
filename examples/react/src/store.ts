import { BroadcastConnector } from "@goodstate/broadcast-connector";
import { IndexDbConnector } from "@goodstate/indexdb-connector";
import { createStore } from "@goodstate/react";
import { SseConnector } from "@goodstate/sse-connector";
import { SyncEngine } from "@goodstate/sync-engine";
import { schema } from "example-schema";

import { reconnectWithBackoff } from "@/modules/sync/reconnect-with-backoff";

/** Store and React hooks of the app, persisted in IndexedDB and synced with other tabs and the sync server. */
const { store, useQuery, useMutation } = createStore(schema);

// @ts-expect-error required for the evaluation harness
globalThis.goodstate = store;

const persistence = new SyncEngine(store, new IndexDbConnector("example-react"));
const broadcast = new SyncEngine(store, new BroadcastConnector("example-react"));
const remote = new SyncEngine(store, new SseConnector(new URL(import.meta.env.VITE_REMOTE_URL, location.origin)));

reconnectWithBackoff(remote);

addEventListener("online", () => remote.reconnect());

if ("connection" in navigator && navigator.connection instanceof EventTarget) {
	navigator.connection.addEventListener("change", () => remote.reconnect());
}

document.addEventListener("visibilitychange", () => {
	if (document.visibilityState === "visible") remote.retry();
});

remote.connect();
broadcast.connect();
persistence.connect();

export { store, useQuery, useMutation };
