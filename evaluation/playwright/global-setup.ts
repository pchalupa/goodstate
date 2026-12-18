import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join } from "node:path";

import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";
import { chromium } from "@playwright/test";

import { profiles } from "../harness/network/profiles.ts";
import { collectEnvironment } from "../harness/results/environment.ts";
import type { RunEnvironment } from "../harness/results/records.ts";
import { describeCommand, git, repositoryRoot, reserveRunFolder } from "../harness/results/run-folder.ts";
import { startRun } from "../harness/results/run.ts";

/** Reads the `version` of the package manifest parsed from `file`. */
function manifestVersion(manifest: unknown, file: string): string {
	let version: string;

	if (isObject(manifest) && isString(manifest.version)) {
		version = manifest.version;
	} else {
		throw new Error(`${file} has no version`);
	}

	return version;
}

/** Creates the run folder and writes `run.json`. */
export default async function globalSetup(): Promise<void> {
	const { directory, startedAt } = reserveRunFolder();
	const playwrightManifestFile = createRequire(import.meta.url).resolve("@playwright/test/package.json");
	const playwrightManifest: unknown = JSON.parse(readFileSync(playwrightManifestFile, "utf8"));
	const browser = await chromium.launch({ channel: "chromium" });
	let chromiumVersion: string;

	try {
		chromiumVersion = browser.version();
	} finally {
		await browser.close();
	}

	const playwrightVersion = manifestVersion(playwrightManifest, playwrightManifestFile);
	const environment = collectEnvironment({
		git,
		repositoryRoot,
		buildsRoot: join(repositoryRoot, "evaluation", ".builds"),
		command: describeCommand(["playwright", ...process.argv.slice(2)]),
		chromium: chromiumVersion,
		playwright: playwrightVersion,
	});
	const run: RunEnvironment = { ...environment, runId: basename(directory), startedAt, profiles: [...profiles] };

	startRun(directory, run);
}
