import { handle } from "@hono/vercel";
import { Redis } from "@upstash/redis";

import { createVercelServer } from "../src/vercel-server.js";

let namespace = "goodstate-example-v2";

if (process.env.VERCEL_ENV === "preview") namespace = "goodstate-example-v2-preview";

const server = createVercelServer(Redis.fromEnv({ automaticDeserialization: false }), namespace);

export const GET = handle(server);

export const POST = handle(server);

export const OPTIONS = handle(server);
