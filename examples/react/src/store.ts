import { BroadcastConnector } from "@goodstate/broadcast-connector";
import { IndexDbConnector } from "@goodstate/indexdb-connector";
import { createStore } from "@goodstate/react";
import { SseConnector } from "@goodstate/sse-connector";
import { SyncEngine } from "@goodstate/sync-engine";
import { schema } from "example-schema";

import { retryWithBackoff } from "@/modules/sync/retry-with-backoff";

const { store, useQuery, useMutation } = createStore(schema);

const persistence = new SyncEngine(store, new IndexDbConnector("example-react"));
const broadcast = new SyncEngine(store, new BroadcastConnector("example-react"));
const remote = new SyncEngine(store, new SseConnector(new URL(import.meta.env.VITE_REMOTE_URL, location.origin)));

retryWithBackoff(remote);

addEventListener("online", () => remote.retry());
document.addEventListener("visibilitychange", () => {
	if (document.visibilityState === "visible") remote.retry();
});

remote.connect();
broadcast.connect();
persistence.connect();

export { store, useQuery, useMutation };
