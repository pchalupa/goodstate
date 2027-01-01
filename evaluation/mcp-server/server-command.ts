import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

export interface ServerCommand {
	readonly command: string;
	readonly args: readonly string[];
}

const loader = pathToFileURL(createRequire(import.meta.url).resolve("tsx")).href;
const script = fileURLToPath(new URL("./server.ts", import.meta.url));

/** Works from any folder, because Claude Code starts the server in an empty one. */
export function serverCommand(taskId: string, stateFile: string): ServerCommand {
	return { command: process.execPath, args: ["--import", loader, script, taskId, stateFile] };
}
