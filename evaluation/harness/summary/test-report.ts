import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { isArray } from "@goodstate/guards/is-array";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";

/** One test of Playwright's JSON report that did not simply pass. */
interface ReportedTest {
	/** Full title, such as `sync.spec.ts > scenario 3 > fails`. */
	title: string;
	status: "failed" | "skipped" | "flaky";
	/** First line of the last result's error message, or `null` without one. */
	error: string | null;
}

/** What Playwright's JSON report says about the tests of a run. */
export interface TestReport {
	total: number;
	passed: number;
	notPassed: ReportedTest[];
}

/** Returns the value as a plain object, or `null`. */
function objectOf(value: unknown): Record<string, unknown> | null {
	let object: Record<string, unknown> | null = null;

	if (isPlainObject(value)) object = value;

	return object;
}

/** Returns the value as an array, or an empty one. */
function arrayOf(value: unknown): readonly unknown[] {
	let array: readonly unknown[] = [];

	if (isArray(value)) array = value;

	return array;
}

/** Returns the first line of the error message of a test's last result, or `null`. */
function errorOf(test: Record<string, unknown>): string | null {
	const result = objectOf(arrayOf(test.results).at(-1));
	const message = objectOf(result?.error)?.message;
	let error: string | null = null;

	if (isString(message)) error = message.split("\n").at(0)?.trim() ?? null;

	return error;
}

/** Counts a test of a spec as passed or records why it did not pass. */
function collectTest(test: Record<string, unknown>, name: string, report: TestReport): void {
	report.total += 1;

	switch (test.status) {
		case "expected":
			report.passed += 1;
			break;
		case "skipped":
			report.notPassed.push({ title: name, status: "skipped", error: null });
			break;
		case "flaky":
			report.notPassed.push({ title: name, status: "flaky", error: errorOf(test) });
			break;
		default:
			report.notPassed.push({ title: name, status: "failed", error: errorOf(test) });
	}
}

/** Collects the tests of a suite and its nested suites with their full titles. */
function collect(suite: Record<string, unknown>, parents: string[], report: TestReport): void {
	const title = suite.title;
	const path = [...parents];

	if (isString(title) && title.length > 0) path.push(title);

	for (const entry of arrayOf(suite.specs)) {
		const spec = objectOf(entry);

		if (spec && isString(spec.title)) {
			const name = [...path, spec.title].join(" > ");

			for (const testEntry of arrayOf(spec.tests)) {
				const test = objectOf(testEntry);

				if (test) collectTest(test, name, report);
			}
		}
	}

	for (const child of arrayOf(suite.suites)) {
		const nested = objectOf(child);

		if (nested) collect(nested, path, report);
	}
}

/** Parses Playwright's JSON report text into pass counts and the tests that failed, were skipped or were flaky. */
export function parseTestReport(text: string): TestReport {
	const document = objectOf(JSON.parse(text));
	const report: TestReport = { total: 0, passed: 0, notPassed: [] };

	if (document && isArray(document.suites)) {
		for (const entry of document.suites) {
			const suite = objectOf(entry);

			if (suite) collect(suite, [], report);
		}
	} else {
		throw new Error("report.json is not a Playwright JSON report");
	}

	return report;
}

/** Loads a run's `report.json`, or `undefined` for a non-Playwright command and `null` when it can't be read. */
export function loadTestReport(directory: string, command: string): TestReport | null | undefined {
	let report: TestReport | null | undefined = undefined;

	if (command.split(" ").includes("playwright")) {
		const file = join(directory, "report.json");

		report = null;

		if (existsSync(file)) {
			try {
				report = parseTestReport(readFileSync(file, "utf8"));
			} catch {
				report = null;
			}
		}
	}

	return report;
}
