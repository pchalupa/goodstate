import { FifoQueue } from "@goodstate/queue/fifo-queue";
import { SseConnector } from "@goodstate/sse-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { schema } from "example-schema";

import { descriptionReviewer } from "./agents/description-reviewer";
import logger from "./logger";

const agentId = "example-description-reviewer";
const agentName = "Description reviewer";

const store = new Store(schema);
const sync = new SyncEngine(store, new SseConnector(new URL(process.env.REMOTE_URL ?? "http://localhost:3001/sync")));

sync.onError((error) => logger.error({ err: error }, "Agent error"));
sync.onStateChange((state) => {
	logger.debug({ state }, "Sync state changed");

	if (state === "disconnected") setTimeout(() => sync.retry(), 5_000);
});
sync.connect();

try {
	await sync.ready();
} catch (error) {
	logger.fatal({ err: error }, "Sync failed to connect, is example-server running?");
	process.exit(1);
}

if (!store.query((state) => state.users.some(({ id }) => id === agentId))) {
	store.mutate((draft) => {
		draft.users.push({ id: agentId, name: agentName, passkeys: [] });
	});
}

const reviews = new FifoQueue();

store.onChange(() => void reviews.add(review));
void reviews.add(review);

/** Posts a review comment on each ticket assigned to the agent and clears the ticket's assignee. */
async function review() {
	const assigned = store.query((state) =>
		state.boards
			.flatMap((board) => board.tickets)
			.filter(({ assignee }) => assignee === agentId)
			.map(({ id, description }) => ({ id, description })),
	);

	for (const { id, description } of assigned) {
		try {
			const { text } = await descriptionReviewer.generate({ prompt: description.trim() });

			store.mutate((draft) => {
				const reviewTicket = draft.boards.flatMap((board) => board.tickets).find((ticket) => ticket.id === id);

				if (reviewTicket) {
					reviewTicket.assignee = "";
					reviewTicket.comments.push({
						id: crypto.randomUUID(),
						author: agentId,
						createdAt: new Date().toISOString(),
						body: text.trim(),
					});
				}
			});
		} catch (error) {
			logger.error({ err: error, ticket: id }, "Review failed");
		}
	}
}
