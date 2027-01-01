import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

import type { ServerCommand } from "./server-command.ts";

/** Starts a server and connects to it as an MCP client, which stops it when it's closed. */
export async function connect({ command, args }: ServerCommand): Promise<Client> {
	const client = new Client({ name: "evaluation", version: "0.0.0" });

	await client.connect(new StdioClientTransport({ command, args: [...args] }));

	return client;
}
