import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Command that starts an MCP server over stdio. */
export interface ServerCommand {
	readonly command: string;
	readonly args: readonly string[];
}

const loader = pathToFileURL(createRequire(import.meta.url).resolve("tsx")).href;
const script = fileURLToPath(new URL("./server.ts", import.meta.url));

/** Returns the command that serves a task's board, which works from any folder. */
export function serverCommand(taskId: string, stateFile: string): ServerCommand {
	return { command: process.execPath, args: ["--import", loader, script, taskId, stateFile] };
}
