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

describe("writeSummary", () => {
	it("summarises a crashed run without records or report in both formats, flagging both", () => {
		const directory = mkdtempSync(join(tmpdir(), "summary-"));

		writeFileSync(join(directory, "run.json"), JSON.stringify(run));

		const { markdown, html } = writeSummary(directory);

		for (const text of [readFileSync(markdown, "utf8"), readFileSync(html, "utf8")]) {
			expect(text).toContain("Run did not finish");
			expect(text).toContain("report.json is missing or unreadable");
		}
	});

	it("rejects a run.json that is not a run environment", () => {
		const directory = mkdtempSync(join(tmpdir(), "summary-"));

		writeFileSync(join(directory, "run.json"), "{}");

		expect(() => writeSummary(directory)).toThrow("not a run environment");
	});
});
