import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";

import { Store } from "@goodstate/store";
import { serve, type ServerType } from "@hono/node-server";
import { Client } from "@modelcontextprotocol/client";
import { getDefaultEnvironment, StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { schema } from "example-schema";
import { createServer } from "example-server/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import configuration from "../../../.mcp.json" with { type: "json" };

const script = {
	command: process.execPath,
	args: ["--import", "tsx", "--experimental-eventsource", fileURLToPath(new URL("./index.ts", import.meta.url))],
};

describe("example-mcp-server", { timeout: 20_000 }, () => {
	let store: Store<typeof schema>;
	let syncServer: ServerType;
	let remoteUrl: string;
	let client: Client;

	/** Starts the server with a command, from the folder Claude Code starts it in, and connects to it. */
	const connect = async (command: { command: string; args: string[] }, folder: string) => {
		const cwd = fileURLToPath(new URL(folder, import.meta.url));
		const env = { ...getDefaultEnvironment(), REMOTE_URL: remoteUrl };
		const transport = new StdioClientTransport({ ...command, cwd, env, stderr: "ignore" });

		await client.connect(transport);

		return transport;
	};
	const addBoard = (name: string) =>
		client.callTool({ name: "mutate", arguments: { patch: [{ op: "add", path: "/boards/-", value: { name } }] } });
	const syncedBoards = () => store.query(({ boards }) => boards.map(({ name }) => name));

	beforeEach(async () => {
		store = new Store(schema);
		client = new Client({ name: "test", version: "1.0.0" });

		const { port } = await new Promise<AddressInfo>((resolve) => {
			syncServer = serve({ fetch: createServer(store).fetch, port: 0 }, resolve);
		});

		remoteUrl = `http://localhost:${port}/sync`;
	});

	afterEach(async () => {
		await client.close();
		syncServer.close();
	});

	it("answers a client that starts it with the command in .mcp.json", async () => {
		await connect(configuration.mcpServers.kanban, "../../..");

		const { structuredContent } = await client.callTool({ name: "schema" });

		expect(structuredContent).toStrictEqual(schema.toJSONSchema());
	});

	it.each(["SIGINT", "SIGTERM"])("sends an edit made right before %s, and then ends", async (signal) => {
		const transport = await connect(script, "..");

		await addBoard("First");
		await vi.waitFor(() => expect(syncedBoards()).toStrictEqual(["First"]), { timeout: 10_000 });
		await addBoard("Last");
		process.kill(transport.pid ?? Number.NaN, signal);
		await vi.waitFor(() => expect(transport.pid).toBeNull(), { timeout: 3_000 });

		expect(syncedBoards()).toStrictEqual(["First", "Last"]);
	});
});
