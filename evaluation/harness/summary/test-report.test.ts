import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { loadTestReport, parseTestReport } from "./test-report";

const report = JSON.stringify({
	suites: [
		{
			title: "sync.spec.ts",
			specs: [],
			suites: [
				{
					title: "",
					specs: [],
					suites: [
						{
							title: "scenario 3",
							specs: [
								{ title: "passes", tests: [{ status: "expected", results: [{ status: "passed" }] }] },
								{
									title: "fails",
									tests: [{ status: "unexpected", results: [{ status: "failed", error: { message: "boom\nstack" } }] }],
								},
								{ title: "skips", tests: [{ status: "skipped", results: [] }] },
								{ title: "flakes", tests: [{ status: "flaky", results: [{ status: "passed" }] }] },
							],
						},
					],
				},
			],
		},
	],
});

describe("parseTestReport", () => {
	it("counts passes and lists the tests that did not pass with their full titles, leaving out untitled suites", () => {
		expect(parseTestReport(report)).toStrictEqual({
			total: 4,
			passed: 1,
			notPassed: [
				{ title: "sync.spec.ts > scenario 3 > fails", status: "failed", error: "boom" },
				{ title: "sync.spec.ts > scenario 3 > skips", status: "skipped", error: null },
				{ title: "sync.spec.ts > scenario 3 > flakes", status: "flaky", error: null },
			],
		});
	});

	it("rejects a document that is no Playwright report", () => {
		expect(() => parseTestReport("{}")).toThrow("not a Playwright JSON report");
	});
});

describe("loadTestReport", () => {
	it("returns undefined for a run that is not a Playwright run", () => {
		expect(loadTestReport(mkdtempSync(join(tmpdir(), "report-")), "vitest run --project convergence")).toBeUndefined();
	});

	it("returns null when the report is missing or unreadable", () => {
		const directory = mkdtempSync(join(tmpdir(), "report-"));

		expect(loadTestReport(directory, "playwright test")).toBeNull();

		mkdirSync(directory, { recursive: true });
		writeFileSync(join(directory, "report.json"), "{ not json");

		expect(loadTestReport(directory, "EVALUATION_TRIALS=1 playwright test")).toBeNull();
	});

	it("reads the report of a Playwright run", () => {
		const directory = mkdtempSync(join(tmpdir(), "report-"));

		writeFileSync(join(directory, "report.json"), report);

		expect(loadTestReport(directory, "playwright test")?.total).toBe(4);
	});
});
