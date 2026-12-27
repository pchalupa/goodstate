import { join } from "node:path";

import { defineConfig, type PlaywrightTestConfig, type ReporterDescription } from "@playwright/test";

import { reserveRunFolder } from "./harness/results/run-folder.ts";
import { clockGuardTitle, clockSkewCases, clockSkewTitle } from "./harness/scenario/clock-skew-cases.ts";

process.env.LOG_LEVEL ??= "silent";

const run = reserveRunFolder();

const clockSkewSpec = "**/clock-skew.spec.ts";

/** Returns a `grep` pattern for tests whose full title ends with `title`, taken literally. */
function endingWith(title: string): RegExp {
	return new RegExp(`${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
}

/**
 * Every spec but scenario 14, or with `EVALUATION_CLOCK_SKEW=true` scenario 14 alone with one project per test, so each
 * test gets a fresh worker whose clock no earlier case pushed ahead.
 */
let specs: Pick<PlaywrightTestConfig, "testDir" | "testMatch" | "testIgnore" | "projects"> = {
	testDir: "./scenarios",
	testMatch: "**/*.spec.ts",
	testIgnore: clockSkewSpec,
};

if (process.env.EVALUATION_CLOCK_SKEW === "true") {
	specs = {
		testDir: "./scenarios",
		testMatch: clockSkewSpec,
		projects: [
			{ name: clockGuardTitle, grep: endingWith(clockGuardTitle) },
			...clockSkewCases.map(clockSkewTitle).map((title) => ({
				name: title,
				grep: endingWith(title),
				dependencies: [clockGuardTitle],
			})),
		],
	};
}

/** Reporters that save outcomes and the summary with the run, except under `--list`, which must leave no run folder. */
let reporter: ReporterDescription[] = [
	["list"],
	["json", { outputFile: join(run.directory, "report.json") }],
	["./playwright/summary-reporter.ts"],
];

if (process.argv.includes("--list")) reporter = [["list"]];

const previews = [
	{ port: 3100, build: "current" },
	{ port: 3101, build: "next" },
	{ port: 3102, build: "current" },
];

export default defineConfig({
	...specs,
	workers: 1,
	fullyParallel: false,
	reporter,
	globalSetup: "./playwright/global-setup.ts",
	globalTeardown: "./playwright/global-teardown.ts",
	outputDir: join(run.directory, "traces"),
	use: {
		channel: "chromium",
		baseURL: "http://localhost:3100",
		trace: "retain-on-failure",
		serviceWorkers: "allow",
	},
	webServer: previews.map(({ port, build }) => ({
		command: `pnpm --filter example-react exec vite preview --outDir ../../evaluation/.builds/${build} --port ${port} --strictPort --bypass-lock`,
		url: `http://localhost:${port}`,
		reuseExistingServer: false,
	})),
});
