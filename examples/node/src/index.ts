import { createHash } from "node:crypto";
import { readFileSync, watch } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { SseConnector } from "@goodstate/sse-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { schema } from "example-schema";

import { logger } from "./modules/logger";

const store = new Store(schema);
const sseSync = new SyncEngine(
	store,
	new SseConnector(new URL(process.env.REMOTE_URL ?? "http://localhost:3001/sync")),
);

const todoBoardId = createHash("md5").update("board:todo").digest("hex");

const root = fileURLToPath(new URL("../../../packages", import.meta.url));

sseSync.onError((error) => logger.error({ err: error }, "Sync failed"));
sseSync.onStateChange((state) => {
	logger.info(`Sync ${state}`);

	if (state === "disconnected") setTimeout(() => sseSync.retry(), 5_000);
});

sseSync.connect();

try {
	await sseSync.ready();
} catch (error) {
	logger.fatal({ err: error }, "Sync failed to connect, is example-server running?");
	process.exit(1);
}

try {
	watch(root, { recursive: true }, (_event, file) => {
		if (file && !/(?:^|[/\\])(?:node_modules|dist|\.[^/\\]*)(?:[/\\]|$)/.test(file)) {
			try {
				const lines = readFileSync(join(root, file), "utf8").split("\n");

				store.mutate((draft) => {
					if (!draft.boards.some((board) => board.id === todoBoardId)) {
						draft.boards.push({
							id: todoBoardId,
							name: "TODO",
							description: "TODO comments in packages/.",
							tickets: [],
						});
					}

					const board = draft.boards.find((entry) => entry.id === todoBoardId);

					if (!board) return;

					const ids = new Set(board.tickets.map((ticket) => ticket.id));

					for (const [index, line] of lines.entries()) {
						const title = /\/\/ TODO: (.+)/.exec(line)?.[1]?.trim();

						if (title) {
							const id = createHash("md5").update(`todo:${file}:${title}`).digest("hex");

							if (!ids.has(id)) {
								board.tickets.push({
									id,
									title,
									description: `${file}:${index + 1}`,
									status: "todo",
									priority: "low",
									assignee: "",
									labels: [],
									comments: [],
									links: [],
								});
							}
						}
					}
				});
			} catch (error) {
				logger.error({ err: error }, "Scan failed");
			}
		}
	});

	logger.info(`Watching ${root} for TODO comments`);
} catch (error) {
	logger.fatal({ err: error }, "Watch failed");
	process.exit(1);
}
