import { Time } from "@goodstate/time";
import { afterEach, describe, expect, it, vi } from "vitest";

import { expected } from "../../protocol/expectations.ts";
import type { FunctionalRecord } from "../results/records.ts";
import {
	assertVerdicts,
	checkRunnerClock,
	matches,
	recordFunctional,
	runFunctional,
	verdictNameMismatch,
} from "./functional.ts";

const collect = () => {
	const records: FunctionalRecord[] = [];

	return { records, write: (record: FunctionalRecord) => records.push(record) };
};

describe("recordFunctional", () => {
	it("copies expected values and derives the outcome", () => {
		const sink = collect();
		const record = recordFunctional(sink, {
			scenario: "6",
			observed: { A: { ticket: { status: "done" } } },
			verdicts: [
				{ name: "deletedOnA", pass: true },
				{ name: "deletedOnB", pass: false },
			],
		});

		expect(sink.records).toStrictEqual([record]);
		expect(record).toMatchObject({
			kind: "functional",
			profile: "unshaped",
			boardSize: null,
			trial: 0,
			seed: null,
			expected: expected("6"),
			outcome: "fail",
			error: null,
			trace: null,
		});
	});

	it("passes when every verdict passes", () => {
		const record = recordFunctional(collect(), {
			scenario: "2a",
			observed: {},
			verdicts: [{ name: "appLoaded", pass: true }],
		});

		expect(record.outcome).toBe("pass");
	});

	it("fails without verdicts", () => {
		expect(recordFunctional(collect(), { scenario: "6", observed: {}, verdicts: [] }).outcome).toBe("fail");
	});
});

describe("verdictNameMismatch", () => {
	it("accepts the protocol's names in order and rejects others", () => {
		expect(
			verdictNameMismatch("6", [
				{ name: "deletedOnA", pass: true },
				{ name: "deletedOnB", pass: true },
			]),
		).toBeNull();
		expect(verdictNameMismatch("6", [{ name: "deletedOnA", pass: true }])).toContain("differ");
		expect(
			verdictNameMismatch("6", [
				{ name: "deletedOnA", pass: true },
				{ name: "renamed", pass: true },
			]),
		).toContain("differ");
		expect(
			verdictNameMismatch("6", [
				{ name: "deletedOnB", pass: true },
				{ name: "deletedOnA", pass: true },
			]),
		).toContain("differ");
		expect(verdictNameMismatch("4", [])).toContain("lists no verdicts");
	});
});

describe("runFunctional", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("records an error without running when the runner clock is ahead of the wall clock", async () => {
		const sink = collect();
		const run = vi.fn(async () => ({ observed: {}, verdicts: [] }));

		vi.useFakeTimers({ now: Time.now().getTime() - 5_000 });

		await expect(runFunctional(sink, { scenario: "6" }, run)).rejects.toThrow("runner clock ahead");

		expect(run).not.toHaveBeenCalled();
		expect(sink.records).toMatchObject([{ outcome: "error", error: "runner clock ahead" }]);
	});

	it("records an error and rethrows when verdict names differ from the protocol", async () => {
		const sink = collect();

		await expect(
			runFunctional(sink, { scenario: "6" }, async () => ({
				observed: {},
				verdicts: [{ name: "renamed", pass: true }],
			})),
		).rejects.toThrow("differ");

		expect(sink.records).toMatchObject([{ outcome: "error", error: expect.stringContaining("renamed") }]);
	});

	it("records an error when the run hangs past the timeout", async () => {
		const sink = collect();

		await expect(runFunctional(sink, { scenario: "6" }, () => new Promise(() => undefined), 20)).rejects.toThrow(
			"timed out",
		);

		expect(sink.records).toMatchObject([{ outcome: "error", error: "scenario timed out after 20 ms" }]);
	});

	it("records the result of a run", async () => {
		const sink = collect();

		await runFunctional(sink, { scenario: "6" }, async () => ({
			observed: {},
			verdicts: [
				{ name: "deletedOnA", pass: true },
				{ name: "deletedOnB", pass: true },
			],
		}));

		expect(sink.records.map(({ outcome }) => outcome)).toStrictEqual(["pass"]);
	});

	it("records an error record and rethrows when the run throws", async () => {
		const sink = collect();

		await expect(
			runFunctional(sink, { scenario: "6" }, () => Promise.reject(new Error("step timed out"))),
		).rejects.toThrow("step timed out");

		expect(sink.records).toMatchObject([{ outcome: "error", error: "step timed out", verdicts: [] }]);
	});
});

describe("checkRunnerClock", () => {
	it("accepts a clock at most 1,000 ms ahead", () => {
		expect(() => checkRunnerClock(1_000)).not.toThrow();
		expect(() => checkRunnerClock(0)).not.toThrow();
	});

	it("rejects a clock further ahead", () => {
		expect(() => checkRunnerClock(1_001)).toThrow("runner clock ahead");
	});
});

describe("matches", () => {
	it("compares only the listed fields", () => {
		expect(matches({ a: 1, b: 2 }, { a: 1 })).toBe(true);
		expect(matches({ a: 1 }, { a: 2 })).toBe(false);
		expect(matches({ a: 1, b: 2 }, { a: 1, b: 3 })).toBe(false);
		expect(matches({ a: { b: 1, c: 2 } }, { a: { b: 1 } })).toBe(true);
		expect(matches(null, { a: 1 })).toBe(false);
	});

	it("requires a key wanted as undefined to be present as undefined", () => {
		expect(matches({ a: undefined }, { a: undefined })).toBe(true);
		expect(matches({}, { a: undefined })).toBe(false);
		expect(matches({ a: 1 }, { a: undefined })).toBe(false);
	});

	it("compares arrays element by element", () => {
		expect(matches([1, 2], [1, 2])).toBe(true);
		expect(matches([1, 2, 3], [1, 2])).toBe(false);
		expect(matches([1, 3], [1, 2])).toBe(false);
	});
});

describe("assertVerdicts", () => {
	const record = (verdicts: Array<{ name: string; pass: boolean }>): FunctionalRecord =>
		recordFunctional(collect(), { scenario: "6", observed: {}, verdicts });

	it("accepts passing verdicts", () => {
		expect(() => assertVerdicts(record([{ name: "deletedOnA", pass: true }]))).not.toThrow();
	});

	it("names every failed verdict", () => {
		const failing = record([
			{ name: "deletedOnA", pass: false },
			{ name: "deletedOnB", pass: false },
		]);

		expect(() => assertVerdicts(failing)).toThrow(/deletedOnA[\s\S]*deletedOnB/);
	});

	it("rejects an empty verdict list", () => {
		expect(() => assertVerdicts(record([]))).toThrow(/verdicts/);
	});

	it("rejects an error record", () => {
		expect(() => assertVerdicts({ ...record([{ name: "a", pass: true }]), outcome: "error" })).toThrow(/outcome/);
	});
});
