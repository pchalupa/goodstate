import { appendFile, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { Agent, AgentRequest } from "./claude-code.ts";
import { runEvals } from "./run-evals.ts";
import { connectTools, type Solution, solutions } from "./solutions.ts";
import { findTask, tasks } from "./tasks.ts";

const model = "claude-opus-5-6";
const some = [findTask("open-high"), findTask("login-bug"), findTask("stale-delete")];

/** Plays an agent that makes real tool calls, and prints what Claude Code would. */
async function play({ server }: AgentRequest, solution: Solution, served = model): Promise<string> {
	const { tools, close } = await connectTools(server);
	const answer = await solution(tools);

	await close();

	const message = { type: "assistant", message: { model: served, content: [] } };
	const result = { type: "result", subtype: "success", structured_output: answer, total_cost_usd: 0.01 };

	return `${JSON.stringify(message)}\n${JSON.stringify(result)}\n`;
}

/** Solves every task with its reference solution. */
const careful: Agent = async (request) => {
	const task = tasks.find((candidate) => candidate.request === request.prompt);
	const solution = solutions[task?.id ?? ""];

	if (solution) return play(request, solution);

	throw new Error(`No solution for ${request.prompt}`);
};

/** Connects, does nothing and gives no answer. */
const idle: Agent = (request) => play(request, async () => undefined);

const broken: Agent = async () => {
	throw new Error("Invalid API key");
};

describe("runEvals", () => {
	let directory: string;

	const options = (agent: Agent) => ({ tasks: some, models: [model], runs: 1, parallel: 3, directory, agent });

	beforeEach(async () => {
		directory = await mkdtemp(join(tmpdir(), "mcp-server-evals-"));
	});

	afterEach(async () => {
		await rm(directory, { recursive: true });
	});

	it("passes an agent that solves the tasks", async () => {
		const records = await runEvals(options(careful));

		expect(records.map(({ task, outcome, problems }) => [task, outcome, problems])).toStrictEqual([
			["open-high", "pass", []],
			["login-bug", "pass", []],
			["stale-delete", "pass", []],
		]);
	});

	it("fails an agent that does nothing", async () => {
		const records = await runEvals(options(idle));

		expect(records.map(({ outcome }) => outcome)).toStrictEqual(["fail", "fail", "fail"]);
		expect(records.map(({ problems }) => problems.at(-1))).toStrictEqual(Array(3).fill("gave no answer"));
	});

	it("keeps an agent that never got to work apart from one that failed", async () => {
		const records = await runEvals(options(broken));

		expect(records.map(({ outcome }) => outcome)).toStrictEqual(["error", "error", "error"]);
		expect(records.flatMap(({ problems }) => problems)).toStrictEqual(Array(3).fill("Invalid API key"));
	});

	it("doesn't count a run that another model answered", async () => {
		const other: Agent = (request) => play(request, async () => ({ count: 6 }), "claude-haiku-5-5");
		const [record] = await runEvals({ ...options(other), tasks: [findTask("open-high")] });

		expect(record).toMatchObject({ outcome: "error", problems: ["claude-haiku-5-5 answered, not claude-opus-5-6"] });
	});

	it("writes a record and keeps the transcript and the board of every run", async () => {
		await runEvals(options(careful));

		const lines = (await readFile(join(directory, "records.jsonl"), "utf8")).trim().split("\n");
		const files = await readdir(join(directory, "transcripts"));

		expect(lines).toHaveLength(3);
		expect(files.toSorted()).toStrictEqual([
			`login-bug-${model}-1.jsonl`,
			`login-bug-${model}-1.state.json`,
			`open-high-${model}-1.jsonl`,
			`open-high-${model}-1.state.json`,
			`stale-delete-${model}-1.jsonl`,
			`stale-delete-${model}-1.state.json`,
		]);
	});

	it("repeats only what is missing, ended in an error, or was cut off", async () => {
		const asked: string[] = [];
		const listen = (agent: Agent): Agent => {
			return (request) => {
				asked.push(request.prompt);

				return agent(request);
			};
		};

		await runEvals({ ...options(careful), tasks: [findTask("open-high")] });
		await runEvals({ ...options(broken), tasks: [findTask("login-bug")] });
		await appendFile(join(directory, "records.jsonl"), '{"task":"stale-delete","mod');

		const records = await runEvals(options(listen(careful)));

		expect(asked.toSorted()).toStrictEqual(
			[findTask("login-bug").request, findTask("stale-delete").request].toSorted(),
		);
		expect(records.map(({ task, outcome }) => [task, outcome])).toStrictEqual([
			["open-high", "pass"],
			["login-bug", "pass"],
			["stale-delete", "pass"],
		]);
		expect(await runEvals(options(broken))).toStrictEqual(records);
	});

	it("never repeats a run that failed, which would only improve the score", async () => {
		const failed = await runEvals(options(idle));

		expect(failed.map(({ outcome }) => outcome)).toStrictEqual(["fail", "fail", "fail"]);
		expect(await runEvals(options(careful))).toStrictEqual(failed);
	});

	it("takes every task once before any task twice", async () => {
		const started: string[] = [];
		const requests = some.map(({ request }) => request);
		const listen: Agent = async ({ prompt }) => {
			started.push(prompt);

			throw new Error("Enough");
		};

		await runEvals({ ...options(listen), runs: 2, parallel: 1 });

		expect(started).toStrictEqual([...requests, ...requests]);
	});

	it("runs as many at once as it's told", async () => {
		let running = 0;
		let most = 0;
		const slow: Agent = async () => {
			running += 1;
			most = Math.max(most, running);
			await new Promise((resolve) => {
				setTimeout(resolve, 20);
			});
			running -= 1;

			throw new Error("Enough");
		};

		await runEvals({ ...options(slow), runs: 2, parallel: 2 });

		expect(most).toBe(2);
	});
});
