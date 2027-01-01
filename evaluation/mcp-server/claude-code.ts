import { execFile } from "node:child_process";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

import type { ServerCommand } from "./server-command.ts";
import { serverName, toolPrefix } from "./transcript.ts";

/** What an agent gets to do one task. */
export interface AgentRequest {
	/** The request, word for word. */
	readonly prompt: string;
	readonly model: string;
	/** JSON Schema of the final answer. */
	readonly answerSchema: object;
	readonly server: ServerCommand;
}

/** Does a task and returns everything it printed, or rejects when it never got to work. */
export type Agent = (request: AgentRequest) => Promise<string>;

/** How to start Claude Code. */
interface ClaudeCodeOptions {
	/** Command and its first arguments, `claude` by default. */
	readonly command?: readonly string[];
	/** Time limit of one run, 5 minutes by default. */
	readonly timeoutMs?: number;
	/** Most one run may spend, 1 USD by default. */
	readonly budgetUsd?: number;
}

const run = promisify(execFile);
const tools = ["schema", "query", "mutate"].map((tool) => `${toolPrefix}${tool}`);

/** Variables a run inherits: what a program needs to start, and where the machine's sign-in is. */
const inherited = ["HOME", "PATH", "USER", "LANG", "TMPDIR", "TERM", "CLAUDE_CONFIG_DIR", "CLAUDE_CODE_OAUTH_TOKEN"];

/** Switches that keep everything but the task out of a run. */
const switches = {
	CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
	CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1",
	CLAUDE_CODE_DISABLE_MODEL_ACCESS_FALLBACK: "1",
	DISABLE_AUTOUPDATER: "1",
	ENABLE_TOOL_SEARCH: "false",
};

/** Creates an agent that is one headless Claude Code process per task, in an empty folder of its own. */
export function createClaudeCode(options: ClaudeCodeOptions = {}): Agent {
	const { command = ["claude"], timeoutMs = 300_000, budgetUsd = 1 } = options;
	const [program = "claude", ...first] = command;

	return async ({ prompt, model, answerSchema, server }) => {
		const cwd = await realpath(await mkdtemp(join(tmpdir(), "mcp-server-evals-")));
		const entries = inherited.map((name) => [name, process.env[name]] as const).filter(([, value]) => isString(value));
		const args = [
			...first,
			"-p",
			prompt,
			"--model",
			model,
			"--restricted",
			"--tools",
			"",
			"--mcp-config",
			JSON.stringify({ mcpServers: { [serverName]: server } }),
			"--strict-mcp-config",
			"--allowedTools",
			tools.join(","),
			"--disable-slash-commands",
			"--no-session-persistence",
			"--json-schema",
			JSON.stringify(answerSchema),
			"--max-budget-usd",
			String(budgetUsd),
			"--output-format",
			"stream-json",
			"--verbose",
		];

		try {
			const running = run(program, args, {
				cwd,
				env: { ...Object.fromEntries(entries), ...switches },
				timeout: timeoutMs,
				killSignal: "SIGKILL",
				maxBuffer: 256 * 1024 * 1024,
			});

			running.child.stdin?.end();

			const { stdout } = await running;

			return stdout;
		} catch (error) {
			if (isObject(error)) {
				if (error.killed === true) {
					const result = `took longer than ${timeoutMs / 1_000} seconds`;

					return `${error.stdout}\n${JSON.stringify({ type: "result", subtype: "timeout", is_error: true, result })}\n`;
				}

				if (isString(error.stdout) && error.stdout.trim() !== "") return error.stdout;

				if (isString(error.stderr) && error.stderr.trim() !== "") {
					throw new Error(error.stderr.trim(), { cause: error });
				}
			}

			throw error;
		} finally {
			await rm(cwd, { recursive: true, force: true });
		}
	};
}
