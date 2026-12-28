import { describe, expect, it } from "vitest";

import { isRunEnvironment, parseRecords } from "./records-reader";

const payload = (overrides: Record<string, unknown>): string =>
	JSON.stringify({
		kind: "payload",
		scenario: "payload-size",
		profile: "loopback",
		boardSize: 10,
		trial: 0,
		seed: null,
		at: "2026-12-16T10:00:00.000Z",
		direction: "up",
		rawBytes: 1,
		wireBytes: 1,
		otherWireBytes: 0,
		contentEncoding: null,
		gzipBytes: 1,
		brotliBytes: 1,
		...overrides,
	});

const line = (trial: number): string => payload({ trial });

const property = (overrides: Record<string, unknown>): string =>
	JSON.stringify({
		kind: "property",
		scenario: "16",
		profile: "in-memory",
		boardSize: null,
		trial: 0,
		seed: 1,
		at: "2026-12-16T10:00:00.000Z",
		property: "replicas converge",
		runs: 500,
		maxOperations: 50,
		replicas: 5,
		minReplicas: 3,
		passed: true,
		counterexample: null,
		applicableRuns: 212,
		...overrides,
	});

const stall = (overrides: Record<string, unknown>): string =>
	JSON.stringify({
		kind: "stall",
		scenario: "13",
		profile: "regular-3g",
		boardSize: 10,
		trial: 0,
		seed: 1,
		at: "2026-12-16T10:00:00.000Z",
		stallMs: 2000,
		editToDisplayMs: 2400,
		stallEndToDisplayMs: 700,
		stallStartMs: 10,
		stallEndMs: 2010,
		editOffsetMs: 201,
		connections: [{ session: "A", atMs: 2100, kind: "push" }],
		missing: false,
		clock: { A: { offsetMs: 1, errorMs: 0.2, driftMs: 0 } },
		...overrides,
	});

const skew = (overrides: Record<string, unknown>): string =>
	JSON.stringify({
		kind: "skew",
		scenario: "14b",
		profile: "unshaped",
		boardSize: null,
		trial: 0,
		seed: null,
		at: "2026-12-16T10:00:00.000Z",
		skewMs: 120000,
		expectedWinner: "B",
		observedWinner: "B",
		lostWindowMs: 150,
		capMs: 15000,
		...overrides,
	});

const functional = (overrides: Record<string, unknown>): string =>
	JSON.stringify({
		kind: "functional",
		scenario: "6",
		profile: "unshaped",
		boardSize: null,
		trial: 0,
		seed: null,
		at: "2026-12-16T10:00:00.000Z",
		expected: { A: { deleted: true } },
		observed: { A: { deleted: true } },
		verdicts: [
			{ name: "deletedOnA", pass: true },
			{ name: "deletedOnB", pass: false },
		],
		outcome: "fail",
		error: null,
		trace: null,
		...overrides,
	});

const timing = (overrides: Record<string, unknown>): string =>
	JSON.stringify({
		kind: "timing",
		scenario: "4",
		profile: "slow-4g",
		boardSize: 1000,
		trial: 0,
		seed: 1,
		at: "2026-12-16T10:00:00.000Z",
		series: "remote",
		direction: "A->B",
		startMs: 0,
		endMs: 1,
		frameEndMs: 1,
		latencyMs: 1,
		frameLatencyMs: 1,
		missing: false,
		lateArrivalMs: null,
		clock: { A: { offsetMs: 1, errorMs: 0.2, driftMs: 0 } },
		...overrides,
	});

/** Every field the summary reads, by the record kind that carries it. */
const kinds: Array<{ kind: string; build: (overrides: Record<string, unknown>) => string; fields: string[] }> = [
	{
		kind: "payload",
		build: payload,
		fields: ["direction", "rawBytes", "wireBytes", "otherWireBytes", "contentEncoding", "gzipBytes", "brotliBytes"],
	},
	{ kind: "skew", build: skew, fields: ["skewMs", "expectedWinner", "observedWinner", "lostWindowMs", "capMs"] },
	{
		kind: "stall",
		build: stall,
		fields: [
			"stallMs",
			"editToDisplayMs",
			"stallEndToDisplayMs",
			"stallStartMs",
			"stallEndMs",
			"editOffsetMs",
			"connections",
			"missing",
			"clock",
		],
	},
	{
		kind: "property",
		build: property,
		fields: [
			"property",
			"runs",
			"maxOperations",
			"replicas",
			"minReplicas",
			"passed",
			"counterexample",
			"applicableRuns",
		],
	},
	{ kind: "functional", build: functional, fields: ["expected", "observed", "verdicts", "outcome", "error"] },
	{
		kind: "timing",
		build: timing,
		fields: [
			"series",
			"direction",
			"startMs",
			"endMs",
			"frameEndMs",
			"latencyMs",
			"frameLatencyMs",
			"missing",
			"lateArrivalMs",
			"clock",
		],
	},
];

describe("parseRecords", () => {
	it("parses every line", () => {
		const result = parseRecords(`${line(0)}\n${line(1)}\n`);

		expect(result.records).toHaveLength(2);
		expect(result.skippedLastLine).toBe(false);
	});

	it("skips and reports a truncated last line", () => {
		const result = parseRecords(`${line(0)}\n{"kind":"pay`);

		expect(result.records).toHaveLength(1);
		expect(result.skippedLastLine).toBe(true);
	});

	it("throws on a malformed line that is not the last", () => {
		expect(() => parseRecords(`${line(0)}\n{"kind":"pay\n${line(1)}\n`)).toThrow(/line 2/);
	});

	it("throws on a parseable but invalid last line", () => {
		expect(() => parseRecords(`${line(0)}\n{"kind":"timing"}\n`)).toThrow(/line 2/);
	});

	it("accepts an empty file", () => {
		expect(parseRecords("")).toStrictEqual({ records: [], skippedLastLine: false });
	});

	it("rejects a value that is not an object and a record of an unknown kind", () => {
		expect(() => parseRecords("5\n")).toThrow(/line 1/);
		expect(() => parseRecords(`${line(0)}\n${payload({ kind: "unknown" })}\n${line(1)}\n`)).toThrow(/line 2/);
	});

	it.each(kinds)("rejects a $kind record that lacks a field the summary reads", ({ build, fields }) => {
		const accepted = ["scenario", "profile", "boardSize", "trial", "seed", "at", ...fields].filter((field) => {
			let rejected = false;

			try {
				parseRecords(build({ [field]: undefined }));
			} catch (error) {
				rejected = error instanceof Error && error.message.includes("line 1 is not an evaluation record");
			}

			return !rejected;
		});

		expect(accepted).toStrictEqual([]);
	});

	it("rejects a trial that is not a number", () => {
		expect(() => parseRecords(payload({ trial: "0" }))).toThrow(/line 1/);
	});

	it("accepts a skew record with a lost window or over-cap", () => {
		expect(parseRecords(`${skew({})}\n${skew({ lostWindowMs: "over-cap" })}\n`).records).toHaveLength(2);
	});

	it("rejects a skew record whose lost window has the wrong type", () => {
		expect(() => parseRecords(skew({ lostWindowMs: "150" }))).toThrow(/line 1/);
	});

	it("accepts a classified stall record with its clock", () => {
		expect(parseRecords(`${stall({})}\n`).records).toHaveLength(1);
	});

	it("rejects a stall record with a mistyped delay or flag, or with any connection that lacks its kind or time", () => {
		const connection = { session: "A", atMs: 2100, kind: "push" };

		expect(() => parseRecords(stall({ editToDisplayMs: "2400" }))).toThrow(/line 1/);
		expect(() => parseRecords(stall({ missing: "false" }))).toThrow(/line 1/);
		expect(() => parseRecords(stall({ connections: [connection, { session: "A", atMs: 1 }] }))).toThrow(/line 1/);
		expect(() => parseRecords(stall({ connections: [{ session: "A", kind: "push" }] }))).toThrow(/line 1/);
	});

	it("rejects a stall or timing record with a clock entry that lacks a number", () => {
		const incomplete = { A: { offsetMs: 1, errorMs: 0.2 } };

		expect(() => parseRecords(stall({ clock: incomplete }))).toThrow(/line 1/);
		expect(() => parseRecords(timing({ clock: incomplete }))).toThrow(/line 1/);
	});

	it("accepts a property record", () => {
		expect(parseRecords(`${property({})}\n`).records).toHaveLength(1);
	});

	it("rejects a property record with a mistyped count, result or counterexample", () => {
		expect(() => parseRecords(property({ applicableRuns: "212" }))).toThrow(/line 1/);
		expect(() => parseRecords(property({ minReplicas: null }))).toThrow(/line 1/);
		expect(() => parseRecords(property({ passed: "true" }))).toThrow(/line 1/);
		expect(() => parseRecords(property({ counterexample: 1 }))).toThrow(/line 1/);
	});

	it("accepts a functional record with or without an error", () => {
		const { records } = parseRecords(`${functional({})}\n${functional({ outcome: "error", error: "boom" })}\n`);

		expect(records).toMatchObject([
			{ kind: "functional", outcome: "fail", error: null },
			{ kind: "functional", outcome: "error", error: "boom" },
		]);
	});

	it("rejects a functional record with mistyped values or with any verdict that lacks its name or result", () => {
		const verdict = { name: "deletedOnA", pass: true };

		expect(() => parseRecords(functional({ observed: "none" }))).toThrow(/line 1/);
		expect(() => parseRecords(functional({ verdicts: [verdict, { pass: true }] }))).toThrow(/line 1/);
		expect(() => parseRecords(functional({ verdicts: [{ name: "deletedOnA", pass: "yes" }] }))).toThrow(/line 1/);
	});

	it("rejects a timing record with a mistyped start mark, latency or missing flag", () => {
		expect(() => parseRecords(timing({ startMs: null }))).toThrow(/line 1/);
		expect(() => parseRecords(`${timing({ latencyMs: "fast" })}\n${line(1)}\n`)).toThrow(/line 1/);
		expect(() => parseRecords(timing({ missing: "false" }))).toThrow(/line 1/);
	});

	it("accepts a timing record whose invalid reason is a string", () => {
		const { records } = parseRecords(`${timing({ invalid: "navigation failed" })}\n`);

		expect(records).toHaveLength(1);
		expect(records[0]).toMatchObject({ invalid: "navigation failed" });
	});

	it("rejects a timing record whose invalid reason is not a string", () => {
		expect(() => parseRecords(`${timing({ invalid: true })}\n${line(1)}\n`)).toThrow(/line 1/);
	});
});

describe("late arrival", () => {
	const late = (lateArrivalMs: unknown): string =>
		timing({ endMs: null, frameEndMs: null, latencyMs: null, frameLatencyMs: null, missing: true, lateArrivalMs });

	it("keeps a number and a null", () => {
		const { records } = parseRecords(`${late(12345.5)}\n${late(null)}\n`);

		expect(records[0]).toMatchObject({ lateArrivalMs: 12345.5 });
		expect(records[1]).toMatchObject({ lateArrivalMs: null });
	});

	it("rejects a value that is neither a number nor null", () => {
		expect(() => parseRecords(`${late("12")}\n${line(1)}\n`)).toThrow(/line 1/);
		expect(() => parseRecords(`${late(true)}\n${line(1)}\n`)).toThrow(/line 1/);
	});
});

describe("isRunEnvironment", () => {
	const run = {
		runId: "r",
		startedAt: "t",
		endedAt: null,
		commit: "c",
		clean: true,
		branch: "main",
		tag: null,
		packages: { a: "1" },
		sources: "workspace",
		lockfileSha256: "x",
		buildsSha256: "feedface",
		command: "c",
		chromium: "1",
		playwright: "1",
		node: "v",
		os: "o",
		cpu: "c",
		profiles: [{ name: "loopback" }],
		seeds: [1],
	};

	it("accepts a complete run", () => {
		expect(isRunEnvironment(run)).toBe(true);
	});

	it("rejects a value that is not an object and a run missing a rendered field", () => {
		expect(isRunEnvironment(null)).toBe(false);
		expect(isRunEnvironment({ ...run, cpu: undefined })).toBe(false);
	});

	it("rejects a run whose clean flag, end time or tag is missing or mistyped", () => {
		expect(isRunEnvironment({ ...run, clean: "true" })).toBe(false);
		expect(isRunEnvironment({ ...run, endedAt: undefined })).toBe(false);
		expect(isRunEnvironment({ ...run, tag: undefined })).toBe(false);
	});

	it("accepts no served builds but rejects a missing or non-string builds hash", () => {
		expect(isRunEnvironment({ ...run, buildsSha256: null })).toBe(true);
		expect(isRunEnvironment({ ...run, buildsSha256: undefined })).toBe(false);
		expect(isRunEnvironment({ ...run, buildsSha256: 1 })).toBe(false);
	});

	it("accepts a missing or null branch but rejects a non-string one", () => {
		expect(isRunEnvironment({ ...run, branch: undefined })).toBe(true);
		expect(isRunEnvironment({ ...run, branch: null })).toBe(true);
		expect(isRunEnvironment({ ...run, branch: 1 })).toBe(false);
	});

	it("rejects non-string package versions and unnamed profiles", () => {
		expect(isRunEnvironment({ ...run, packages: { a: 1 } })).toBe(false);
		expect(isRunEnvironment({ ...run, profiles: [{}] })).toBe(false);
	});
});
