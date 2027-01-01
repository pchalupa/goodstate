import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

import { isObject } from "@goodstate/guards/is-object";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createClaudeCode } from "./claude-code.ts";
import { readTranscript } from "./transcript.ts";

const loader = pathToFileURL(createRequire(import.meta.url).resolve("tsx")).href;
const command = [process.execPath, "--import", loader, fileURLToPath(new URL("./stand-in.ts", import.meta.url))];
const server = { command: "node", args: ["server.ts", "login-bug", "/tmp/state.json"] };
const answerSchema = { type: "object" };

const request = (prompt: string) => ({ prompt, model: "claude-haiku-5-5", answerSchema, server });

/** Runs the stand-in and returns what it saw of its surroundings. */
async function look(prompt: string): Promise<{ args: unknown[]; env: object; files: unknown; folder: string }> {
	const seen: unknown = JSON.parse(await createClaudeCode({ command })(request(prompt)));

	if (isObject(seen) && Array.isArray(seen.args) && isObject(seen.env)) {
		return { args: seen.args, env: seen.env, files: seen.files, folder: String(seen.folder) };
	}

	throw new Error("The stand-in printed something else");
}

describe("createClaudeCode", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("asks for the request word for word, with the model and the form of the answer", async () => {
		const { args } = await look("Assign the login bug to Ann.");

		expect(args.slice(0, 4)).toStrictEqual(["-p", "Assign the login bug to Ann.", "--model", "claude-haiku-5-5"]);
		expect(args[args.indexOf("--json-schema") + 1]).toBe(JSON.stringify(answerSchema));
		expect(args[args.indexOf("--max-budget-usd") + 1]).toBe("1");
	});

	it("gives the agent our server's three tools and nothing else", async () => {
		const { args } = await look("Anything");

		expect(args[args.indexOf("--tools") + 1]).toBe("");
		expect(args).toContain("--strict-mcp-config");
		expect(args[args.indexOf("--mcp-config") + 1]).toBe(JSON.stringify({ mcpServers: { kanban: server } }));
		expect(args[args.indexOf("--allowedTools") + 1]).toBe("mcp__kanban__schema,mcp__kanban__query,mcp__kanban__mutate");
	});

	it("runs in an empty folder of its own, which it removes", async () => {
		const first = await look("Anything");
		const second = await look("Anything");

		expect(first.files).toStrictEqual([]);
		expect(first.folder).not.toBe(second.folder);
		expect(existsSync(first.folder)).toBe(false);
	});

	it("hides the session it was started from, and any API key", async () => {
		vi.stubEnv("CLAUDECODE", "1");
		vi.stubEnv("ANTHROPIC_API_KEY", "secret");

		const { args, env } = await look("Anything");

		expect(env).not.toHaveProperty("CLAUDECODE");
		expect(env).not.toHaveProperty("ANTHROPIC_API_KEY");
		expect(env).toMatchObject({ HOME: process.env.HOME, CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1" });
		expect(args).toContain("--restricted");
	});

	it("returns what was printed even when Claude Code exits with an error", async () => {
		expect((await look("fail with a result")).args).toContain("fail with a result");
	});

	it("reports a crash with what Claude Code said", async () => {
		await expect(createClaudeCode({ command })(request("crash"))).rejects.toThrow("Invalid API key");
	});

	it("gives up after the time limit, and keeps what was printed until then", async () => {
		const output = await createClaudeCode({ command, timeoutMs: 1_500 })(request("hang"));

		expect(output).toContain('{"type":"system","subtype":"init"}');
		expect(readTranscript(output).error).toBe("took longer than 1.5 seconds");
	});
});
