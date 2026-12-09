import { Store } from "@goodstate/store";
import { serve } from "@hono/node-server";
import { schema } from "example-schema";

import { createServer } from "./server.js";
import { logger } from "./services/logger.js";

const server = serve({ fetch: createServer(new Store(schema)).fetch, port: Number(process.env.PORT) }, ({ port }) =>
	logger.info(`Serving http://localhost:${port}/sync`),
);

const shutdown = () => {
	server.close();

	if ("closeAllConnections" in server) server.closeAllConnections();
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
