import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { logger } from "../harness/logger.ts";
import { git } from "../harness/results/run-folder.ts";
import { createClaudeCode } from "./claude-code.ts";
import { connect } from "./mcp-client.ts";
import { type EvalRun, isEvalRun } from "./records.ts";
import { runEvals } from "./run-evals.ts";
import { serverCommand } from "./server-command.ts";
import { renderSummary } from "./summary.ts";
import { findTask, tasks } from "./tasks.ts";

const defaultModels = ["claude-opus-5-6", "claude-haiku-5-5"];

/** Reads a flag that has to be a whole number above zero. */
function readCount(flag: string, text: string): number {
	const value = Number(text);

	if (Number.isInteger(value) && value > 0) return value;

	throw new Error(`--${flag} takes a whole number above zero, not "${text}"`);
}

try {
	const { values } = parseArgs({
		options: {
			model: { type: "string", multiple: true, default: defaultModels },
			task: { type: "string", multiple: true, default: tasks.map(({ id }) => id) },
			runs: { type: "string", default: "3" },
			parallel: { type: "string", default: "4" },
			resume: { type: "string" },
		},
	});
	const runs = readCount("runs", values.runs);
	const parallel = readCount("parallel", values.parallel);
	const taskIds = values.task.map((id) => findTask(id).id);
	const alias = values.model.find((model) => !/^claude-.+-\d/.test(model));

	if (alias !== undefined) {
		throw new Error(`--model takes a full model id such as ${defaultModels[0]}, not "${alias}"`);
	}

	const folder = mkdtempSync(join(tmpdir(), "mcp-server-evals-"));
	const client = await connect(serverCommand("open-high", join(folder, "state.json")));
	const tools = `${JSON.stringify((await client.listTools()).tools, null, "\t")}\n`;

	await client.close();
	rmSync(folder, { recursive: true });

	let run: EvalRun;
	let directory: string;

	if (values.resume === undefined) {
		let version: string;

		try {
			version = execFileSync("claude", ["--version"], { encoding: "utf8" });
		} catch (error) {
			throw new Error("Claude Code isn't installed: `claude --version` failed", { cause: error });
		}

		run = {
			startedAt: new Date().toISOString(),
			commit: git(["rev-parse", "HEAD"]).trim(),
			branch: git(["branch", "--show-current"]).trim(),
			clean: git(["status", "--porcelain"]).trim() === "",
			claudeCode: version.replace(/ .*/s, ""),
			models: values.model,
			runs,
			tasks: taskIds,
		};
		directory = join(import.meta.dirname, "results", `${run.startedAt.replaceAll(":", "-")}-${run.commit.slice(0, 7)}`);
		mkdirSync(directory, { recursive: true });
		writeFileSync(join(directory, "run.json"), `${JSON.stringify(run, null, "\t")}\n`);
		writeFileSync(join(directory, "tools.json"), tools);
	} else {
		directory = resolve(values.resume);

		if (!existsSync(join(directory, "run.json"))) throw new Error(`${directory} isn't a run folder`);

		const earlier: unknown = JSON.parse(readFileSync(join(directory, "run.json"), "utf8"));

		if (!isEvalRun(earlier)) throw new Error(`${directory} isn't a run folder`);

		if (readFileSync(join(directory, "tools.json"), "utf8") !== tools) {
			throw new Error("The tools have changed since that run started, so its results can't be mixed with new ones");
		}

		run = earlier;
	}

	const all = run.tasks.length * run.models.length * run.runs;

	logger.info(`Runs: ${all}, ${parallel} at a time and 1 USD each at most. Results: ${directory}`);

	const records = await runEvals({
		tasks: run.tasks.map(findTask),
		models: run.models,
		runs: run.runs,
		parallel,
		directory,
		agent: createClaudeCode(),
		runDidFinish: ({ task, model, run: number, outcome, problems }) => {
			logger.info([`${task}, ${model}, run ${number}: ${outcome}`, ...problems].join("\n  "));
		},
	});
	const summary = renderSummary(run, records);

	writeFileSync(join(directory, "summary.md"), summary);
	process.stdout.write(`\n${summary}\n`);

	if (records.some(({ outcome }) => outcome === "error")) {
		logger.warn("Some runs ended in an error. Repeat them with --resume and the run folder.");
		process.exitCode = 1;
	}
} catch (error) {
	logger.error(String(error).replace(/^Error: /, ""));
	process.exitCode = 1;
}
