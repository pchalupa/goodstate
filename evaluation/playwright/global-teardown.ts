import { isString } from "@goodstate/guards/is-string";

import { finishRun } from "../harness/results/run.ts";

/** Finishes `run.json`; `summary.md` and `summary.html` follow from the summary reporter once `report.json` exists. */
export default function globalTeardown(): void {
	const directory = process.env.EVALUATION_RUN_DIR;

	if (isString(directory)) finishRun(directory);
}
