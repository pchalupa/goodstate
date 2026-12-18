import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { isRunEnvironment, parseRecords } from "./records-reader.ts";
import type { RunEnvironment } from "./records.ts";

/** Creates the run folder and writes its `run.json`. */
export function startRun(directory: string, run: RunEnvironment): void {
	mkdirSync(directory, { recursive: true });
	writeFileSync(join(directory, "run.json"), `${JSON.stringify(run, null, "\t")}\n`);
}

/** Sets `endedAt` and the seeds used in the run folder's `run.json`, if it has one. */
export function finishRun(directory: string): void {
	const runFile = join(directory, "run.json");

	if (existsSync(runFile)) {
		const run: unknown = JSON.parse(readFileSync(runFile, "utf8"));

		if (isRunEnvironment(run)) {
			endRun(directory, runFile, run);
		} else {
			throw new Error(`${runFile} is not a run environment`);
		}
	}
}

/** Writes `run.json` with `endedAt` set and the seeds of the run folder's records added. */
function endRun(directory: string, runFile: string, run: RunEnvironment): void {
	const recordsFile = join(directory, "records.jsonl");
	let text = "";

	if (existsSync(recordsFile)) text = readFileSync(recordsFile, "utf8");

	const { records } = parseRecords(text);
	const seeds = new Set(run.seeds);

	for (const record of records) {
		if (typeof record.seed === "number") seeds.add(record.seed);
	}

	const ended = { ...run, endedAt: new Date().toISOString(), seeds: [...seeds].toSorted((a, b) => a - b) };

	writeFileSync(runFile, `${JSON.stringify(ended, null, "\t")}\n`);
}
