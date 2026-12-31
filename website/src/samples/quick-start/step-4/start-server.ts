import { serve } from "@hono/node-server";

import { app } from "./server";

serve({ fetch: app.fetch, port: 3001 }, () => console.log("Serving http://localhost:3001/sync"));
