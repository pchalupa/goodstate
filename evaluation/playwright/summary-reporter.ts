import { existsSync } from "node:fs";
import { join } from "node:path";

import { isString } from "@goodstate/guards/is-string";
import type { Reporter } from "@playwright/test/reporter";

import { writeSummary } from "../harness/summary/write-summary.ts";

/** Reporter that writes `summary.md` after global teardown, once the JSON reporter has written `report.json`. */
export default class SummaryReporter implements Reporter {
	public onEnd(): void {
		const directory = process.env.EVALUATION_RUN_DIR;

		if (isString(directory) && existsSync(join(directory, "run.json"))) writeSummary(directory);
	}
}
