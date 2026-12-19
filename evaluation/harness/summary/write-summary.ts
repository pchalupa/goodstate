import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { isRunEnvironment, parseRecords } from "../results/records-reader.ts";
import { renderSummary } from "./summary.ts";
import { loadTestReport } from "./test-report.ts";

/** Writes `summary.md` of a run folder from its `run.json`, `records.jsonl` and `report.json`, and returns its path. */
export function writeSummary(directory: string): string {
	const runFile = join(directory, "run.json");
	const run: unknown = JSON.parse(readFileSync(runFile, "utf8"));
	let markdown: string;

	if (isRunEnvironment(run)) {
		const recordsFile = join(directory, "records.jsonl");
		let text = "";

		if (existsSync(recordsFile)) text = readFileSync(recordsFile, "utf8");

		const { records, skippedLastLine } = parseRecords(text);
		const notes: string[] = [];

		if (skippedLastLine) {
			notes.push(
				"records.jsonl: skipped a truncated or unparseable last line (the run may have been killed mid-write)",
			);
		}

		const report = loadTestReport(directory, run.command);

		markdown = resolve(directory, "summary.md");
		writeFileSync(markdown, renderSummary(run, records, notes, report));
	} else {
		throw new Error(`${runFile} is not a run environment`);
	}

	return markdown;
}
