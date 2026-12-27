import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { Time } from "@goodstate/time";
import { expect, test } from "@playwright/test";

import { expected, verdictNames } from "../../protocol/expectations.ts";
import type { FunctionalRecord, Session } from "../results/records.ts";

/** One named check of a functional scenario. */
export type Verdict = FunctionalRecord["verdicts"][number];

/** The functional scenario run a record describes. */
export interface FunctionalScenario {
	scenario: string;
	/** Network profile name, `unshaped` when omitted. */
	profile?: string;
	boardSize?: number | null;
	trial?: number;
	seed?: number | null;
}

/** What a functional scenario observed and decided. */
export interface FunctionalResult {
	observed: Partial<Record<Session, unknown>>;
	verdicts: Verdict[];
	/** Trace path to record, which defaults to Playwright's for a failed run. */
	trace?: string | null;
}

/** Destination of functional records, such as the run's `records.jsonl`. */
export interface RecordSink {
	write(record: FunctionalRecord): void;
}

const maxRunnerClockAheadMs = 1_000;

/** Returns how far the runner's logical clock is ahead of its wall clock, in ms. */
export function runnerClockAheadMs(): number {
	return Time.now().getTime() - Date.now();
}

/** Throws `runner clock ahead` when the runner's clock is more than 1,000 ms ahead of the wall clock. */
export function checkRunnerClock(aheadMs: number = runnerClockAheadMs()): void {
	if (aheadMs > maxRunnerClockAheadMs) throw new Error("runner clock ahead");
}

/** Returns whether `actual` deeply contains `wanted`, whose arrays must match in full and `undefined` fields exist. */
export function matches(actual: unknown, wanted: unknown): boolean {
	let result = false;

	if (isArray(wanted)) {
		result =
			isArray(actual) && actual.length === wanted.length && wanted.every((item, index) => matches(actual[index], item));
	} else if (isObject(wanted)) {
		if (isObject(actual)) {
			result = Object.entries(wanted).every(([key, value]) => {
				let matched: boolean;

				if (value === undefined) {
					matched = key in actual && actual[key] === undefined;
				} else {
					matched = matches(actual[key], value);
				}

				return matched;
			});
		}
	} else {
		result = Object.is(actual, wanted);
	}

	return result;
}

/** Writes a record with the scenario's expected values. */
function write(
	writer: RecordSink,
	scenario: FunctionalScenario,
	result: FunctionalResult,
	outcome: FunctionalRecord["outcome"],
	error: string | null,
): FunctionalRecord {
	let trace = result.trace ?? null;

	if (trace === null && (outcome === "fail" || outcome === "error")) {
		try {
			trace = test.info().outputPath("trace.zip");
		} catch {
			trace = null;
		}
	}

	const record: FunctionalRecord = {
		kind: "functional",
		scenario: scenario.scenario,
		profile: scenario.profile ?? "unshaped",
		boardSize: scenario.boardSize ?? null,
		trial: scenario.trial ?? 0,
		seed: scenario.seed ?? null,
		at: new Date().toISOString(),
		expected: expected(scenario.scenario),
		observed: result.observed,
		verdicts: result.verdicts,
		outcome,
		error,
		trace,
	};

	writer.write(record);

	return record;
}

/** Writes a `pass` or `fail` functional record derived from the verdicts and returns it. */
export function recordFunctional(
	writer: RecordSink,
	scenario: FunctionalScenario & FunctionalResult,
): FunctionalRecord {
	let outcome: FunctionalRecord["outcome"] = "fail";

	if (scenario.verdicts.length > 0 && scenario.verdicts.every(({ pass }) => pass)) outcome = "pass";

	return write(writer, scenario, scenario, outcome, null);
}

/** Returns a message when `verdicts` don't carry exactly the names the protocol lists for `scenario`, else `null`. */
export function verdictNameMismatch(scenario: string, verdicts: readonly Verdict[]): string | null {
	const wanted = verdictNames[scenario];
	let mismatch: string | null;

	if (wanted === undefined) {
		mismatch = `Protocol lists no verdicts for scenario ${scenario}`;
	} else {
		const names = verdicts.map(({ name }) => name);

		if (names.length === wanted.length && names.every((name, index) => name === wanted[index])) {
			mismatch = null;
		} else {
			mismatch = `Verdicts [${names.join(", ")}] differ from the protocol's [${wanted.join(", ")}] for scenario ${scenario}`;
		}
	}

	return mismatch;
}

/** Default limit of a functional run, under Playwright's 30 s test timeout so its `error` record gets written. */
const defaultTimeoutMs = 25_000;

/** Runs and records the scenario, or records an `error` and rethrows if it throws, times out or misnames verdicts. */
export async function runFunctional(
	writer: RecordSink,
	scenario: FunctionalScenario,
	run: () => Promise<FunctionalResult>,
	timeoutMs: number = defaultTimeoutMs,
): Promise<FunctionalRecord> {
	let result: FunctionalResult = { observed: {}, verdicts: [] };
	let timer: NodeJS.Timeout | undefined;

	try {
		checkRunnerClock();
		result = await Promise.race([
			run(),
			new Promise<never>((_resolve, reject) => {
				timer = setTimeout(() => reject(new Error(`scenario timed out after ${timeoutMs} ms`)), timeoutMs);
			}),
		]);

		const mismatch = verdictNameMismatch(scenario.scenario, result.verdicts);

		if (mismatch) throw new Error(mismatch);
	} catch (error) {
		let message = String(error);

		if (error instanceof Error) message = error.message;

		write(writer, scenario, result, "error", message);

		throw error;
	} finally {
		clearTimeout(timer);
	}

	return recordFunctional(writer, { ...scenario, ...result });
}

/** Fails unless `record` isn't an `error` and has verdicts that all passed, naming every failed verdict. */
export function assertVerdicts(record: FunctionalRecord): void {
	expect(record.outcome, record.error ?? "outcome").not.toBe("error");
	expect(record.verdicts.length, "verdicts").toBeGreaterThan(0);
	expect(
		record.verdicts.filter(({ pass }) => !pass).map(({ name }) => name),
		"failed verdicts",
	).toStrictEqual([]);
}
