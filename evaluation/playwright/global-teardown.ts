import { isString } from "@goodstate/guards/is-string";

import { finishRun } from "../harness/results/run.ts";

/** Sets `endedAt` and the records' seeds in `run.json`, before the summary reporter writes `summary.md`. */
export default function globalTeardown(): void {
	const directory = process.env.EVALUATION_RUN_DIR;

	if (isString(directory)) finishRun(directory);
}
