import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

import type { EvaluationRecord } from "./records";

/** Creates a writer that appends each record to `records.jsonl` in a run folder. */
export function createResultsWriter(directory: string): { write(record: EvaluationRecord): void } {
	mkdirSync(directory, { recursive: true });
	const file = join(directory, "records.jsonl");

	return {
		write(record) {
			appendFileSync(file, `${JSON.stringify(record)}\n`);
		},
	};
}
