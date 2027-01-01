import { renameSync, writeFileSync } from "node:fs";

import { McpServer } from "@goodstate/mcp-server";

import { createTaskStore } from "./task-store.ts";
import { findTask } from "./tasks.ts";

const [taskId, stateFile] = process.argv.slice(2);

if (taskId === undefined || stateFile === undefined) throw new Error("Usage: server.ts <task id> <state file>");

const store = createTaskStore(findTask(taskId), (state) => {
	writeFileSync(`${stateFile}.part`, JSON.stringify(state));
	renameSync(`${stateFile}.part`, stateFile);
});

new McpServer(store).serveStdio();
