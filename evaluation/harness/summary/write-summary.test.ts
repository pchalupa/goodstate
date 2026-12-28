import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { writeSummary } from "./write-summary";

const run = {
	runId: "r",
	startedAt: "t",
	endedAt: null,
	commit: "c",
	clean: true,
	branch: "main",
	tag: null,
	packages: {},
	sources: "workspace",
	lockfileSha256: "x",
	buildsSha256: null,
	command: "playwright test",
	chromium: "1",
	playwright: "1",
	node: "v",
	os: "o",
	cpu: "c",
	profiles: [],
	seeds: [],
};

const timing = {
	kind: "timing",
	scenario: "4",
	profile: "loopback",
	boardSize: 10,
	trial: 0,
	seed: null,
	at: "t",
	series: "remote",
	direction: "A->B",
	startMs: 0,
	endMs: 10,
	frameEndMs: 12,
	latencyMs: 10,
	frameLatencyMs: 12,
	missing: false,
	lateArrivalMs: null,
	clock: {},
};

const report = {
	suites: [{ title: "sync.spec.ts", specs: [{ title: "syncs", tests: [{ status: "expected", results: [] }] }] }],
};

describe("writeSummary", () => {
	it("summarizes the records and the report of a run, noting a truncated last record", () => {
		const directory = mkdtempSync(join(tmpdir(), "summary-"));

		writeFileSync(join(directory, "run.json"), JSON.stringify({ ...run, endedAt: "t" }));
		writeFileSync(join(directory, "records.jsonl"), `${JSON.stringify(timing)}\n{"kind":"tim`);
		writeFileSync(join(directory, "report.json"), JSON.stringify(report));

		const file = writeSummary(directory);
		const text = readFileSync(file, "utf8");

		expect(file).toBe(join(directory, "summary.md"));
		expect(text).toContain("| 4 | remote | A->B | loopback | 10 | 1 | 0 | 10 |");
		expect(text).toContain("- records.jsonl: skipped a truncated or unparsable last line");
		expect(text).toContain("1 of 1 tests passed");
		expect(text).not.toContain("Run did not finish");
		expect(text).not.toContain("report.json is missing");
	});

	it("summarizes a crashed run without records or report, flagging both", () => {
		const directory = mkdtempSync(join(tmpdir(), "summary-"));

		writeFileSync(join(directory, "run.json"), JSON.stringify(run));

		const text = readFileSync(writeSummary(directory), "utf8");

		expect(text).toContain("Run did not finish");
		expect(text).toContain("report.json is missing or unreadable");
		expect(text).toContain("No timing records.");
		expect(text).not.toContain("records.jsonl");
	});

	it("rejects a run.json that is not a run environment", () => {
		const directory = mkdtempSync(join(tmpdir(), "summary-"));

		writeFileSync(join(directory, "run.json"), "{}");

		expect(() => writeSummary(directory)).toThrow("not a run environment");
	});
});
