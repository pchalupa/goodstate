import { isArray } from "@goodstate/guards/is-array";
import { isBoolean } from "@goodstate/guards/is-boolean";
import { isNull } from "@goodstate/guards/is-null";
import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

import type { EvaluationRecord, RunEnvironment } from "./records";

/** Reads a property of an object as unknown. */
function field(value: object, key: string): unknown {
	return Reflect.get(value, key);
}

/** Narrows to a finite number. */
function isNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value);
}

/** Checks that every named field is a string. */
function hasStrings(value: object, keys: string[]): boolean {
	return keys.every((key) => isString(field(value, key)));
}

/** Checks that every named field is a number. */
function hasNumbers(value: object, keys: string[]): boolean {
	return keys.every((key) => isNumber(field(value, key)));
}

/** Checks that every named field is a number or null. */
function hasNullableNumbers(value: object, keys: string[]): boolean {
	return keys.every((key) => isNull(field(value, key)) || isNumber(field(value, key)));
}

/** Checks that every named field is a boolean. */
function hasBooleans(value: object, keys: string[]): boolean {
	return keys.every((key) => isBoolean(field(value, key)));
}

/** Checks the clock entries of a timing record. */
function hasClock(value: object): boolean {
	const clock = field(value, "clock");
	let valid = false;

	if (isObject(clock)) {
		valid = Object.values(clock).every(
			(entry) => isObject(entry) && hasNumbers(entry, ["offsetMs", "errorMs", "driftMs"]),
		);
	}

	return valid;
}

/** Checks the fields specific to a record's kind. */
function hasKindFields(value: object): boolean {
	let valid = false;

	switch (field(value, "kind")) {
		case "timing": {
			const invalid = field(value, "invalid");

			valid =
				hasStrings(value, ["series", "direction"]) &&
				hasNumbers(value, ["startMs"]) &&
				hasNullableNumbers(value, ["endMs", "frameEndMs", "latencyMs", "frameLatencyMs", "lateArrivalMs"]) &&
				hasBooleans(value, ["missing"]) &&
				(invalid === undefined || isString(invalid)) &&
				hasClock(value);
			break;
		}
		case "functional": {
			const verdicts = field(value, "verdicts");
			const error = field(value, "error");

			valid =
				hasStrings(value, ["outcome"]) &&
				(isNull(error) || isString(error)) &&
				isObject(field(value, "expected")) &&
				isObject(field(value, "observed")) &&
				isArray(verdicts) &&
				verdicts.every(
					(verdict) => isObject(verdict) && hasStrings(verdict, ["name"]) && hasBooleans(verdict, ["pass"]),
				);
			break;
		}
		case "stall": {
			const connections = field(value, "connections");

			valid =
				hasNumbers(value, ["stallMs", "stallStartMs", "stallEndMs", "editOffsetMs"]) &&
				hasNullableNumbers(value, ["editToDisplayMs", "stallEndToDisplayMs"]) &&
				hasBooleans(value, ["missing"]) &&
				isArray(connections) &&
				connections.every(
					(entry) => isObject(entry) && hasStrings(entry, ["session", "kind"]) && hasNumbers(entry, ["atMs"]),
				) &&
				hasClock(value);
			break;
		}
		case "payload": {
			const encoding = field(value, "contentEncoding");

			valid =
				hasStrings(value, ["direction"]) &&
				hasNumbers(value, ["rawBytes", "wireBytes", "otherWireBytes", "gzipBytes", "brotliBytes"]) &&
				(isNull(encoding) || isString(encoding));
			break;
		}
		case "skew": {
			const lost = field(value, "lostWindowMs");

			valid =
				hasNumbers(value, ["skewMs"]) &&
				hasStrings(value, ["expectedWinner", "observedWinner"]) &&
				(isNumber(lost) || lost === "over-cap") &&
				hasNullableNumbers(value, ["capMs"]);
			break;
		}
		case "property": {
			const counterexample = field(value, "counterexample");

			valid =
				hasStrings(value, ["property"]) &&
				hasNumbers(value, ["runs", "maxOperations", "replicas", "minReplicas", "applicableRuns"]) &&
				hasBooleans(value, ["passed"]) &&
				(isNull(counterexample) || isString(counterexample));
			break;
		}
	}

	return valid;
}

/** Narrows a parsed value to an evaluation record by checking every field the summary reads. */
function isEvaluationRecord(value: unknown): value is EvaluationRecord {
	return (
		isObject(value) &&
		hasStrings(value, ["scenario", "profile", "at"]) &&
		hasNumbers(value, ["trial"]) &&
		hasNullableNumbers(value, ["boardSize", "seed"]) &&
		hasKindFields(value)
	);
}

/** Narrows a parsed value to the run environment by checking every field the summary reads. */
export function isRunEnvironment(value: unknown): value is RunEnvironment {
	let valid = false;

	if (isObject(value)) {
		const { packages, profiles, seeds, endedAt, branch, tag, buildsSha256 } = {
			packages: field(value, "packages"),
			profiles: field(value, "profiles"),
			seeds: field(value, "seeds"),
			endedAt: field(value, "endedAt"),
			branch: field(value, "branch"),
			tag: field(value, "tag"),
			buildsSha256: field(value, "buildsSha256"),
		};

		valid =
			hasStrings(value, [
				"runId",
				"startedAt",
				"commit",
				"lockfileSha256",
				"command",
				"chromium",
				"playwright",
				"node",
				"os",
				"cpu",
				"sources",
			]) &&
			hasBooleans(value, ["clean"]) &&
			(branch === undefined || isNull(branch) || isString(branch)) &&
			(isNull(tag) || isString(tag)) &&
			(isNull(buildsSha256) || isString(buildsSha256)) &&
			(isNull(endedAt) || isString(endedAt)) &&
			isObject(packages) &&
			Object.values(packages).every(isString) &&
			isArray(profiles) &&
			profiles.every((profile) => isObject(profile) && hasStrings(profile, ["name"])) &&
			isArray(seeds) &&
			seeds.every(isNumber);
	}

	return valid;
}

/** Parses `records.jsonl`, tolerating an unparseable last line and rejecting any other bad line. */
export function parseRecords(text: string): { records: EvaluationRecord[]; skippedLastLine: boolean } {
	const lines = text.split("\n");

	if (lines.at(-1) === "") lines.pop();

	const records: EvaluationRecord[] = [];
	let skippedLastLine = false;

	for (const [index, line] of lines.entries()) {
		const isLast = index === lines.length - 1;
		let value: unknown;
		let parsed = false;

		try {
			value = JSON.parse(line);
			parsed = true;
		} catch (error) {
			if (isLast) {
				skippedLastLine = true;
			} else {
				throw new Error(`records.jsonl line ${index + 1} is not valid JSON`, { cause: error });
			}
		}

		if (parsed) {
			if (isEvaluationRecord(value)) {
				records.push(value);
			} else {
				throw new Error(`records.jsonl line ${index + 1} is not an evaluation record`);
			}
		}
	}

	return { records, skippedLastLine };
}
