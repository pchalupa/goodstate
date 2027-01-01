import { appendFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { Agent } from "./claude-code.ts";
import { gradeRun } from "./grade.ts";
import { measure } from "./measures.ts";
import { type EvalRecord, parseRecords } from "./records.ts";
import { serverCommand } from "./server-command.ts";
import type { Task } from "./tasks.ts";
import { readTranscript } from "./transcript.ts";

interface EvalOptions {
	readonly tasks: readonly Task[];
	readonly models: readonly string[];
	readonly runs: number;
	readonly parallel: number;
	/** May hold the records of an earlier start. */
	readonly directory: string;
	readonly agent: Agent;
	readonly runDidFinish?: (record: EvalRecord) => void;
}

const keyOf = (task: string, model: string, run: number) => `${task}-${model}-${run}`;

/** Skips runs that already passed or failed, so a restart only repeats errors and what's missing. */
export async function runEvals(options: EvalOptions): Promise<EvalRecord[]> {
	const { tasks, models, runs, parallel, directory, agent, runDidFinish } = options;
	const file = join(directory, "records.jsonl");

	await mkdir(join(directory, "transcripts"), { recursive: true });
	await appendFile(file, "");

	const earlier = parseRecords(await readFile(file, "utf8"));
	const latest = new Map(earlier.map((record) => [keyOf(record.task, record.model, record.run), record]));
	const jobs = Array.from({ length: runs }, (_, index) => index + 1).flatMap((run) =>
		tasks.flatMap((task) => models.map((model) => ({ task, model, run, key: keyOf(task.id, model, run) }))),
	);
	const waiting = jobs.filter(({ key }) => (latest.get(key)?.outcome ?? "error") === "error").values();
	const work = async () => {
		for (const { task, model, run, key } of waiting) {
			const stateFile = join(directory, "transcripts", `${key}.state.json`);
			let transcript = readTranscript("");
			let transcriptFile = "";
			let outcome: EvalRecord["outcome"] = "error";
			let problems: string[];

			await rm(stateFile, { force: true });

			try {
				const server = serverCommand(task.id, stateFile);
				const output = await agent({ prompt: task.request, model, answerSchema: task.answer, server });

				transcriptFile = join("transcripts", `${key}.jsonl`);
				await writeFile(join(directory, transcriptFile), output);
				transcript = readTranscript(output);

				if (transcript.error !== undefined) throw new Error(transcript.error);

				const other = transcript.models.find((served) => served !== model && !served.startsWith(`${model}-`));

				if (other !== undefined) throw new Error(`${other} answered, not ${model}`);

				const state: unknown = JSON.parse(await readFile(stateFile, "utf8"));

				problems = gradeRun(task, { state, answer: transcript.answer });

				if (transcript.overBudget) problems.push("spent its whole budget");

				if (problems.length === 0) outcome = "pass";
				else outcome = "fail";
			} catch (error) {
				problems = [String(error).replace(/^Error: /, "")];
			}

			const { calls, turns, seconds, costUsd } = transcript;
			const record: EvalRecord = {
				task: task.id,
				model,
				run,
				outcome,
				problems,
				...measure(calls),
				turns,
				seconds,
				costUsd,
				transcript: transcriptFile,
				at: new Date().toISOString(),
			};

			latest.set(key, record);
			await appendFile(file, `${JSON.stringify(record)}\n`);
			runDidFinish?.(record);
		}
	};

	await writeFile(`${file}.part`, earlier.map((record) => `${JSON.stringify(record)}\n`).join(""));
	await rename(`${file}.part`, file);
	await Promise.all(Array.from({ length: parallel }, work));

	return jobs.flatMap(({ key }) => latest.get(key) ?? []);
}
