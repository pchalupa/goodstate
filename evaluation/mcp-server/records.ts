import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

import type { Measures } from "./measures.ts";

/** What was measured, stored in `run.json`. */
export interface EvalRun {
	/** ISO 8601 time of the first start. */
	readonly startedAt: string;
	readonly commit: string;
	/** Checked-out branch, empty on a detached HEAD. */
	readonly branch: string;
	/** Whether the working tree had no uncommitted changes. */
	readonly clean: boolean;
	/** Version of Claude Code. */
	readonly claudeCode: string;
	readonly models: readonly string[];
	/** How often each model does each task. */
	readonly runs: number;
	/** Ids of the tasks. */
	readonly tasks: readonly string[];
}

/** One run of a task, stored as a line of `records.jsonl`. */
export interface EvalRecord extends Measures {
	readonly task: string;
	readonly model: string;
	readonly run: number;
	/** `error` for a run that says nothing about the agent. */
	readonly outcome: "pass" | "fail" | "error";
	/** What went wrong, empty for a pass. */
	readonly problems: readonly string[];
	readonly turns: number;
	readonly seconds: number;
	/** Cost as Claude Code reports it. */
	readonly costUsd: number;
	/** Path of the transcript in the run folder, empty when nothing was printed. */
	readonly transcript: string;
	/** ISO 8601 time the run finished. */
	readonly at: string;
}

const isText = (values: readonly unknown[]) => values.every(isString);
const isCount = (values: readonly unknown[]) => values.every((value) => typeof value === "number");

/** Tells whether a value is what `run.json` holds. */
export function isEvalRun(value: unknown): value is EvalRun {
	return (
		isObject(value) &&
		isText([value.startedAt, value.commit, value.branch, value.claudeCode]) &&
		typeof value.clean === "boolean" &&
		isCount([value.runs]) &&
		isArray(value.models) &&
		isText(value.models) &&
		isArray(value.tasks) &&
		isText(value.tasks)
	);
}

/** Tells whether a value is a record, whole and of the right types. */
function isEvalRecord(value: unknown): value is EvalRecord {
	return (
		isObject(value) &&
		isText([value.task, value.model, value.transcript, value.at]) &&
		["pass", "fail", "error"].some((outcome) => outcome === value.outcome) &&
		isCount([value.run, value.calls, value.refused, value.read, value.patches, value.guarded]) &&
		isCount([value.turns, value.seconds, value.costUsd]) &&
		isArray(value.problems) &&
		isText(value.problems)
	);
}

/** Reads the records of a file, and skips a line that was cut off when the runner was killed. */
export function parseRecords(text: string): EvalRecord[] {
	return text.split("\n").flatMap((line) => {
		try {
			const record: unknown = JSON.parse(line);

			if (isEvalRecord(record)) return [record];
		} catch {
			return [];
		}

		return [];
	});
}
