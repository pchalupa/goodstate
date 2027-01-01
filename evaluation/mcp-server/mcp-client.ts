import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

import type { ServerCommand } from "./server-command.ts";

/** Closing the client stops the server. */
export async function connect({ command, args }: ServerCommand): Promise<Client> {
	const client = new Client({ name: "evaluation", version: "0.0.0" });

	await client.connect(new StdioClientTransport({ command, args: [...args] }));

	return client;
}
