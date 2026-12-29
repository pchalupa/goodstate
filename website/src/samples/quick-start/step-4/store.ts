import { BroadcastConnector } from "@goodstate/broadcast-connector";
import { IndexDbConnector } from "@goodstate/indexdb-connector";
import { SseConnector } from "@goodstate/sse-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";

import { schema } from "./schema";

export const store = new Store(schema);

const persistence = new SyncEngine(store, new IndexDbConnector("quick-start"));
const broadcast = new SyncEngine(store, new BroadcastConnector("quick-start"));
const remote = new SyncEngine(store, new SseConnector(new URL("http://localhost:3001/sync")));

remote.onStateChange((state) => {
	if (state === "disconnected") setTimeout(() => remote.retry(), 5_000);
});
remote.onError((error) => console.error(error));
persistence.onError((error) => console.error(error));
broadcast.onError((error) => console.error(error));

persistence.connect();
broadcast.connect();
remote.connect();
