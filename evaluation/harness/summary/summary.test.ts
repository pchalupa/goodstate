import { describe, expect, it } from "vitest";

import type { RunEnvironment, StallRecord, TimingRecord } from "../results/records";
import { renderSummary } from "./summary";

const header = { profile: "loopback", boardSize: 10, trial: 0, seed: null, at: "2026-12-16T10:00:00.000Z" };

const run: RunEnvironment = {
	runId: "run-1",
	startedAt: "2026-12-16T10:00:00.000Z",
	endedAt: "2026-12-16T11:00:00.000Z",
	commit: "abc123",
	clean: true,
	branch: "main",
	tag: null,
	packages: { "@goodstate/store": "1.0.0" },
	sources: "workspace",
	lockfileSha256: "deadbeef",
	buildsSha256: "feedface",
	command: "pnpm evaluate",
	chromium: "130",
	playwright: "1.50",
	node: "v26",
	os: "darwin",
	cpu: "m1",
	profiles: [],
	seeds: [1],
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

describe("timing statistics", () => {
	it("reports the median and p95 of the arrived samples side by side", () => {
		const samples = Array.from({ length: 30 }, (_, trial) => timing({ trial, latencyMs: trial + 1 }));
		const summary = renderSummary(run, [...samples, timing({ trial: 30, missing: true, latencyMs: null })]);

		expect(summary).toContain("| Missing | Median ms | p95 ms |");
		expect(summary).toContain("| 4 | remote | A->B | loopback | 10 | 30 | 1 | 15.5 | 29 |");
	});

	it("reports late arrivals as a count with median and maximum, apart from the statistics", () => {
		const late = (lateArrivalMs: number) =>
			timing({ latencyMs: null, endMs: null, frameEndMs: null, frameLatencyMs: null, missing: true, lateArrivalMs });
		const records = [timing({ latencyMs: 10 }), late(12_000), late(14_000), late(20_000)];
		const summary = renderSummary(run, records);

		expect(summary).toContain("| 4 | remote | A->B | loopback | 10 | 1 | 3 | 10 |");
		expect(summary).toContain("3 (median 14000, max 20000)");
	});

	it("counts a record without latency as missing and flags it", () => {
		const record = timing({ latencyMs: null, endMs: null, missing: false, trial: 7 });
		const summary = renderSummary(run, [record]);

		expect(summary).toContain("| 4 | remote | A->B | loopback | 10 | 0 | 1 |");
		expect(summary).toContain("4/remote/A->B/loopback/10 trial 7 has no latency");
	});

	it("flags an invalid timing sample with its reason and counts it as missing", () => {
		const record = timing({
			scenario: "4b",
			series: "load-online",
			direction: "A",
			profile: "unshaped",
			latencyMs: null,
			endMs: null,
			missing: true,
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

	it("flags a missing report", () => {
		expect(renderSummary(run, [], [], null)).toContain("report.json is missing or unreadable");
	});

	it("flags a timing or stall batch whose clock drift exceeds the bound, by magnitude", () => {
		const stall: StallRecord = {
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
			clock: { B: { offsetMs: 1, errorMs: 0.5, driftMs: -3.1 } },
		};
		const drifting = timing({ clock: { B: { offsetMs: 1, errorMs: 0.5, driftMs: -3.1 } } });

		expect(renderSummary(run, [drifting])).toContain("clock drift 3.1 ms exceeds 2 ms");
		expect(renderSummary(run, [stall])).toContain("clock drift 3.1 ms exceeds 2 ms");
	});

	it("flags a timing batch whose clock error exceeds the bound", () => {
		const record = timing({ clock: { A: { offsetMs: 1, errorMs: 2.6, driftMs: 0.1 } } });

		expect(renderSummary(run, [record])).toContain("clock error 2.6 ms exceeds 2 ms");
	});
});
