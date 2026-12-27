import { describe, expect, it } from "vitest";

import type {
	FunctionalRecord,
	PayloadRecord,
	PropertyRecord,
	RunEnvironment,
	SkewRecord,
	StallRecord,
	TimingRecord,
} from "../results/records";
import { renderSummary } from "./summary";
import type { TestReport } from "./test-report";

const header = { profile: "loopback", boardSize: 10, trial: 0, seed: null, at: "2026-12-16T10:00:00.000Z" };

const run: RunEnvironment = {
	runId: "run-1",
	startedAt: "2026-12-16T10:00:00.000Z",
	endedAt: "2026-12-16T11:00:00.000Z",
	commit: "abc123",
	clean: true,
	branch: "main",
	tag: null,
	packages: { "@goodstate/store": "1.0.0", "@goodstate/time": "2.0.0" },
	sources: "workspace",
	lockfileSha256: "deadbeef",
	buildsSha256: "feedface",
	command: "pnpm evaluate",
	chromium: "130",
	playwright: "1.50",
	node: "v26",
	os: "darwin",
	cpu: "m1",
	profiles: [
		{ name: "loopback", oneWayDelayMs: 0, downKbps: null, upKbps: null, source: null, version: null },
		{ name: "slow-4g", oneWayDelayMs: 75, downKbps: 1638.4, upKbps: 750, source: "lighthouse", version: "v12.0.0" },
	],
	seeds: [1, 2],
};

const timing = (overrides: Partial<TimingRecord>): TimingRecord => ({
	...header,
	kind: "timing",
	scenario: "4",
	series: "remote",
	direction: "A->B",
	startMs: 0,
	endMs: 10,
	frameEndMs: 12,
	latencyMs: 10,
	frameLatencyMs: 12,
	missing: false,
	lateArrivalMs: null,
	clock: {},
	...overrides,
});

const stall = (overrides: Partial<StallRecord>): StallRecord => ({
	...header,
	kind: "stall",
	scenario: "13",
	stallMs: 5000,
	editToDisplayMs: 5200,
	stallEndToDisplayMs: 200,
	stallStartMs: 1000,
	stallEndMs: 6000,
	editOffsetMs: 203,
	connections: [],
	missing: false,
	clock: {},
	...overrides,
});

const functional = (overrides: Partial<FunctionalRecord>): FunctionalRecord => ({
	...header,
	kind: "functional",
	scenario: "6",
	boardSize: null,
	expected: { A: { deleted: true } },
	observed: { A: { deleted: true } },
	verdicts: [
		{ name: "deletedOnA", pass: true },
		{ name: "deletedOnB", pass: true },
	],
	outcome: "pass",
	error: null,
	trace: null,
	...overrides,
});

const payload = (overrides: Partial<PayloadRecord>): PayloadRecord => ({
	...header,
	kind: "payload",
	scenario: "payload",
	direction: "up",
	rawBytes: 100,
	wireBytes: 50,
	otherWireBytes: 0,
	contentEncoding: "gzip",
	gzipBytes: 40,
	brotliBytes: 30,
	...overrides,
});

const skew = (overrides: Partial<SkewRecord>): SkewRecord => ({
	...header,
	kind: "skew",
	scenario: "14b",
	boardSize: null,
	skewMs: 120_000,
	expectedWinner: "B",
	observedWinner: "B",
	lostWindowMs: 150,
	capMs: 15_000,
	...overrides,
});

const property = (overrides: Partial<PropertyRecord>): PropertyRecord => ({
	...header,
	kind: "property",
	scenario: "16",
	boardSize: null,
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

describe("timing statistics", () => {
	it("reports the statistics of the arrived samples of a batch in one row", () => {
		const samples = Array.from({ length: 30 }, (_, trial) =>
			timing({ trial, latencyMs: trial + 1, frameLatencyMs: trial + 3 }),
		);
		const summary = renderSummary(run, [...samples, timing({ trial: 30, missing: true, latencyMs: null })]);

		expect(summary).toContain(
			[
				"## Timings",
				"",
				"| Scenario | Series | Direction | Profile | Board size | n | Missing | Median ms | p95 ms | p90 ms | Min ms | Max ms | Frame median ms | Late arrivals ms |",
				"| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
				"| 4 | remote | A->B | loopback | 10 | 30 | 1 | 15.5 | 29 | 27 | 1 | 30 | 17.5 | 0 |",
				"",
			].join("\n"),
		);
		expect(summary).not.toContain("counted as missing");
	});

	it("keeps the board sizes of a series in separate rows", () => {
		const summary = renderSummary(run, [
			timing({ boardSize: 10, latencyMs: 10 }),
			timing({ boardSize: 1000, latencyMs: 30 }),
			timing({ boardSize: null, latencyMs: 50 }),
		]);

		expect(summary).toContain("| 4 | remote | A->B | loopback | 10 | 1 | 0 | 10 |");
		expect(summary).toContain("| 4 | remote | A->B | loopback | 1000 | 1 | 0 | 30 |");
		expect(summary).toContain("| 4 | remote | A->B | loopback | n/a | 1 | 0 | 50 |");
	});

	it("rounds a fractional statistic to one decimal", () => {
		const summary = renderSummary(run, [timing({ latencyMs: 10.04 }), timing({ trial: 1, latencyMs: 20.08 })]);

		expect(summary).toContain(
			"| 4 | remote | A->B | loopback | 10 | 2 | 0 | 15.1 | 20.1 | 20.1 | 10.0 | 20.1 | 12 | 0 |",
		);
	});

	it("reports late arrivals as a count with median and maximum, apart from the statistics", () => {
		const late = (lateArrivalMs: number) =>
			timing({ latencyMs: null, endMs: null, frameEndMs: null, frameLatencyMs: null, missing: true, lateArrivalMs });
		const records = [timing({ latencyMs: 10 }), late(12_000), late(14_000), late(20_000)];
		const summary = renderSummary(run, records);

		expect(summary).toContain("| 4 | remote | A->B | loopback | 10 | 1 | 3 | 10 |");
		expect(summary).toContain("3 (median 14000, max 20000)");
	});

	it("counts a record without latency as missing, without statistics, and flags it", () => {
		const record = timing({ latencyMs: null, endMs: null, frameLatencyMs: null, missing: false, trial: 7 });
		const summary = renderSummary(run, [record]);

		expect(summary).toContain("| 4 | remote | A->B | loopback | 10 | 0 | 1 | n/a | n/a | n/a | n/a | n/a | n/a | 0 |");
		expect(summary).toContain("4/remote/A->B/loopback/10 trial 7 has no latency");
	});

	it("flags an invalid timing sample with its reason and counts it as missing, whatever it measured", () => {
		const record = timing({
			scenario: "4b",
			series: "load-online",
			direction: "A",
			profile: "unshaped",
			trial: 4,
			invalid: "navigation not served by the service worker",
		});
		const summary = renderSummary(run, [record]);

		expect(summary).toContain("| 4b | load-online | A | unshaped | 10 | 0 | 1 |");
		expect(summary).toContain(
			"4b/load-online/A/unshaped/10 trial 4 is invalid (navigation not served by the service worker); counted as missing",
		);
	});
});

describe("run flags", () => {
	it("flags a run off the main branch at the top", () => {
		for (const branch of ["feature", null, undefined]) {
			expect(
				renderSummary({ ...run, branch }, []).startsWith("> **Not a reportable run:** not on the main branch"),
			).toBe(true);
		}
	});

	it("flags a dirty working tree at the top", () => {
		expect(
			renderSummary({ ...run, clean: false }, []).startsWith("> **Not a reportable run:** dirty working tree"),
		).toBe(true);
	});

	it("does not flag a clean untagged run on main", () => {
		expect(renderSummary(run, [])).not.toContain("Not a reportable run");
	});

	it("flags a run without an end time as crashed", () => {
		expect(renderSummary({ ...run, endedAt: null }, [])).toContain("**Run did not finish:**");
		expect(renderSummary(run, [])).not.toContain("Run did not finish");
	});

	it("flags a report that is missing, but not a run that has none", () => {
		expect(renderSummary(run, [], [], null)).toContain("- report.json is missing or unreadable");
		expect(renderSummary(run, [])).not.toContain("report.json");
	});

	it("flags a timing or stall batch whose clock drift exceeds the bound, by magnitude", () => {
		const clock = { B: { offsetMs: 1, errorMs: 0.5, driftMs: -3.1 } };

		expect(renderSummary(run, [timing({ clock })])).toContain(
			"- Timing batch 4/remote/A->B/loopback/10 (session B): clock drift 3.1 ms exceeds 2 ms",
		);
		expect(renderSummary(run, [stall({ clock })])).toContain(
			"- Timing batch 13/loopback/5000 ms stall/10 (session B): clock drift 3.1 ms exceeds 2 ms",
		);
	});

	it("flags a timing batch whose clock error exceeds the bound", () => {
		const record = timing({ clock: { A: { offsetMs: 1, errorMs: 2.6, driftMs: 0.1 } } });

		expect(renderSummary(run, [record])).toContain("clock error 2.6 ms exceeds 2 ms");
	});

	it("does not flag a batch whose clock drift and error stay within the bound", () => {
		const record = timing({ clock: { A: { offsetMs: 1, errorMs: 2, driftMs: -2 } } });

		expect(renderSummary(run, [record])).not.toContain("exceeds");
	});
});

describe("result tables", () => {
	it("lists functional cases by scenario with their outcome, verdicts, values and error", () => {
		const summary = renderSummary(run, [
			functional({}),
			functional({
				trial: 1,
				observed: {},
				verdicts: [{ name: "deletedOnA", pass: false }],
				outcome: "error",
				error: "expected a | b\nreceived c",
			}),
			functional({ scenario: "7", verdicts: [{ name: "everyEditExactlyOnce", pass: false }], outcome: "fail" }),
		]);

		expect(summary).toContain(
			[
				"## Functional results",
				"",
				"### Scenario 6",
				"",
				"| Scenario | Profile | Outcome | Trial | Verdicts | Expected | Observed | Error |",
				"| --- | --- | --- | --- | --- | --- | --- | --- |",
				'| 6 | loopback | pass | 0 | deletedOnA: pass, deletedOnB: pass | {"A":{"deleted":true}} | {"A":{"deleted":true}} |  |',
				'| 6 | loopback | error | 1 | deletedOnA: fail | {"A":{"deleted":true}} | {} | expected a \\| b received c |',
				"",
				"### Scenario 7",
				"",
				"| Scenario | Profile | Outcome | Trial | Verdicts | Expected | Observed | Error |",
				"| --- | --- | --- | --- | --- | --- | --- | --- |",
				'| 7 | loopback | fail | 0 | everyEditExactlyOnce: fail | {"A":{"deleted":true}} | {"A":{"deleted":true}} |  |',
				"",
				"## Timings",
			].join("\n"),
		);
	});

	it("reports the delays of the arrived stall trials, the edit offsets and the connections per stall length", () => {
		const summary = renderSummary(run, [
			stall({
				connections: [
					{ session: "A", atMs: 5100, kind: "event-stream" },
					{ session: "A", atMs: 5150, kind: "push" },
				],
			}),
			stall({
				trial: 1,
				editToDisplayMs: 5400,
				stallEndToDisplayMs: 400,
				editOffsetMs: 205,
				connections: [
					{ session: "A", atMs: 5100, kind: "event-stream" },
					{ session: "B", atMs: 5200, kind: "other" },
				],
			}),
			stall({
				trial: 2,
				editToDisplayMs: null,
				stallEndToDisplayMs: null,
				editOffsetMs: 207,
				missing: true,
				connections: [
					{ session: "A", atMs: 5100, kind: "event-stream" },
					{ session: "A", atMs: 5300, kind: "unknown" },
				],
			}),
			stall({ stallMs: 2000, editToDisplayMs: 2100, stallEndToDisplayMs: 100, editOffsetMs: 50 }),
		]);

		expect(summary).toContain(
			[
				"## Stalls",
				"",
				"| Scenario | Profile | Stall ms | n | Missing | Edit to display median ms | Edit to display p95 ms | Stall end to display median ms | Stall end to display p95 ms | Edit offset median ms | Reconnects (event streams) | Pushes | Other connections | Unclassified |",
				"| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
				"| 13 | loopback | 5000 | 2 | 1 | 5300 | 5400 | 300 | 400 | 205 | 3 | 1 | 1 | 1 |",
				"| 13 | loopback | 2000 | 1 | 0 | 2100 | 2100 | 100 | 100 | 50 | 0 | 0 | 0 | 0 |",
				"",
			].join("\n"),
		);
	});

	it("reports the median payload sizes per board size and direction", () => {
		const summary = renderSummary(run, [
			payload({ rawBytes: 100, wireBytes: 50, otherWireBytes: 0, gzipBytes: 40, brotliBytes: 30 }),
			payload({ trial: 1, rawBytes: 300, wireBytes: 70, otherWireBytes: 4, gzipBytes: 60, brotliBytes: 50 }),
			payload({ trial: 2, rawBytes: 200, wireBytes: 60, otherWireBytes: 2, gzipBytes: 50, brotliBytes: 40 }),
			payload({
				direction: "down",
				rawBytes: 500,
				wireBytes: 90,
				contentEncoding: null,
				gzipBytes: 80,
				brotliBytes: 70,
			}),
			payload({ boardSize: 1000, rawBytes: 9000, wireBytes: 900, gzipBytes: 800, brotliBytes: 700 }),
		]);

		expect(summary).toContain(
			[
				"## Payload sizes",
				"",
				"| Scenario | Profile | Board size | Direction | n | Raw bytes | Wire bytes | Other wire bytes | Encoding | Gzip bytes | Brotli bytes |",
				"| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
				"| payload | loopback | 10 | up | 3 | 200 | 60 | 2 | gzip | 50 | 40 |",
				"| payload | loopback | 10 | down | 1 | 500 | 90 | 0 | none | 80 | 70 |",
				"| payload | loopback | 1000 | up | 1 | 9000 | 900 | 0 | gzip | 800 | 700 |",
				"",
			].join("\n"),
		);
	});

	it("lists every clock-skew trial with its winners, lost window and cap", () => {
		const summary = renderSummary(run, [
			skew({}),
			skew({ trial: 1, skewMs: -120_000, observedWinner: "neither", lostWindowMs: "over-cap", capMs: null }),
		]);

		expect(summary).toContain(
			[
				"## Clock skew",
				"",
				"| Scenario | Profile | Trial | Skew ms | Expected winner | Observed winner | Lost window ms | Cap ms |",
				"| --- | --- | --- | --- | --- | --- | --- | --- |",
				"| 14b | loopback | 0 | 120000 | B | B | 150 | 15000 |",
				"| 14b | loopback | 1 | -120000 | B | neither | over-cap | none |",
				"",
			].join("\n"),
		);
	});

	it("lists every property with its range of replicas and result, and the counterexample of a failed one", () => {
		const summary = renderSummary(run, [
			property({}),
			property({
				property: "deleted tickets stay deleted",
				minReplicas: 5,
				passed: false,
				counterexample: '{"seed":7}',
				applicableRuns: 500,
			}),
			property({ property: "tickets appear once", passed: false }),
		]);

		expect(summary).toContain(
			[
				"## Property tests",
				"",
				"| Property | Runs | Max operations | Replicas | Applicable | Result |",
				"| --- | --- | --- | --- | --- | --- |",
				"| replicas converge | 500 | 50 | 3–5 | applicable in 212 of 500 runs | pass |",
				"| deleted tickets stay deleted | 500 | 50 | 5 | applicable in 500 of 500 runs | fail |",
				"| tickets appear once | 500 | 50 | 3–5 | applicable in 212 of 500 runs | fail |",
				"",
				'Counterexample for deleted tickets stay deleted: `{"seed":7}`',
				"",
				"Counterexample for tickets appear once: `none recorded`",
				"",
			].join("\n"),
		);
	});

	it("counts Playwright's tests and lists the ones that did not pass", () => {
		const report: TestReport = {
			total: 4,
			passed: 2,
			notPassed: [
				{ title: "sync.spec.ts > fails", status: "failed", error: "boom" },
				{ title: "sync.spec.ts > skips", status: "skipped", error: null },
			],
		};

		expect(renderSummary(run, [], [], report)).toContain(
			[
				"## Test outcomes",
				"",
				"2 of 4 tests passed; 2 failed, were skipped or flaky.",
				"",
				"| Status | Test | Error |",
				"| --- | --- | --- |",
				"| failed | sync.spec.ts > fails | boom |",
				"| skipped | sync.spec.ts > skips |  |",
				"",
				"## Functional results",
			].join("\n"),
		);
		expect(renderSummary(run, [], [], { total: 3, passed: 3, notPassed: [] })).toContain(
			"## Test outcomes\n\n3 of 3 tests passed; 0 failed, were skipped or flaky.\n\n## Functional results",
		);
	});

	it("describes the run and says which kinds of record it has none of", () => {
		expect(renderSummary({ ...run, endedAt: null, branch: null, buildsSha256: null }, [])).toMatchInlineSnapshot(`
			"> **Run did not finish:** no end time in run.json, so the run crashed or was killed; results are partial
			> **Not a reportable run:** not on the main branch

			# Evaluation run run-1

			## Environment

			| Field | Value |
			| --- | --- |
			| Run | run-1 |
			| Started | 2026-12-16T10:00:00.000Z |
			| Ended | not finished |
			| Commit | abc123 |
			| Branch | none |
			| Tag | none |
			| Clean tree | true |
			| Command | pnpm evaluate |
			| Packages | @goodstate/store@1.0.0, @goodstate/time@2.0.0 |
			| Sources | workspace |
			| Lockfile SHA-256 | deadbeef |
			| Served builds SHA-256 | none served |
			| Chromium | 130 |
			| Playwright | 1.50 |
			| Node | v26 |
			| OS | darwin |
			| CPU | m1 |
			| Profiles | loopback, slow-4g |
			| Seeds | 1, 2 |

			## Functional results

			No functional records.

			## Timings

			No timing records.

			## Stalls

			No stall records.

			## Payload sizes

			No payload records.

			## Clock skew

			No skew records.

			## Property tests

			No property records.
			"
		`);
	});
});
