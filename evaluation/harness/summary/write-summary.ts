import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { isRunEnvironment, parseRecords } from "../results/records-reader.ts";
import { loadBrandAssets } from "./brand-assets.ts";
import { renderSummaryHtml } from "./summary-html.ts";
import { renderSummary } from "./summary.ts";
import { loadTestReport } from "./test-report.ts";

/** Paths of the summaries written for a run. */
export interface SummaryFiles {
	markdown: string;
	html: string;
}

/** Writes `summary.md` and `summary.html` of a run folder from its `run.json`, `records.jsonl` and `report.json`. */
export function writeSummary(directory: string): SummaryFiles {
	const runFile = join(directory, "run.json");
	const run: unknown = JSON.parse(readFileSync(runFile, "utf8"));
	let files: SummaryFiles;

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
		const markdown = resolve(directory, "summary.md");
		const html = resolve(directory, "summary.html");

		writeFileSync(markdown, renderSummary(run, records, notes, report));
		writeFileSync(html, renderSummaryHtml(loadBrandAssets(), run, records, notes, report));

		files = { markdown, html };
	} else {
		throw new Error(`${runFile} is not a run environment`);
	}

	return files;
}
