import { describe, expect, it } from "vitest";

import type { EvalRecord, EvalRun } from "./records.ts";
import { passInterval, renderSummary } from "./summary.ts";

const run: EvalRun = {
	startedAt: "2026-12-31T13:30:00.000Z",
	commit: "851fa18e0000000000000000000000000000000000",
	branch: "feat/store-mcp-server",
	clean: false,
	claudeCode: "2.1.358",
	models: ["claude-opus-5-6"],
	runs: 3,
	tasks: ["open-high", "stale-delete"],
};

/** Makes a record of a run that passed, with some fields changed. */
const record = (fields: Partial<EvalRecord>): EvalRecord => ({
	task: "stale-delete",
	model: "claude-opus-5-6",
	run: 1,
	outcome: "pass",
	problems: [],
	calls: 3,
	refused: 0,
	read: 1_000,
	patches: 1,
	guarded: 1,
	turns: 4,
	seconds: 10,
	costUsd: 0.05,
	transcript: "transcripts/stale-delete-claude-opus-5-6-1.jsonl",
	at: "2026-12-31T13:31:00.000Z",
	...fields,
});

describe("passInterval", () => {
	it("gives the 95% Wilson interval", () => {
		const [low, high] = passInterval(52, 54);

		expect(low).toBeCloseTo(0.875, 2);
		expect(high).toBeCloseTo(0.99, 2);
	});

	it("knows nothing without a run", () => {
		expect(passInterval(0, 0)).toStrictEqual([0, 1]);
	});

	it("stays between none and all", () => {
		expect(passInterval(3, 3)[1]).toBeLessThanOrEqual(1);
		expect(passInterval(0, 3)[0]).toBeGreaterThanOrEqual(0);
	});
});

describe("renderSummary", () => {
	it("says what was measured", () => {
		expect(renderSummary(run, [])).toContain(
			"Claude Code 2.1.358 on commit 851fa18e (feat/store-mcp-server) with uncommitted changes, started 2026-12-31T13:30:00.000Z.",
		);
	});

	it("gives the pass rate of a model and leaves out the runs that ended in an error", () => {
		const summary = renderSummary(run, [
			record({ run: 1 }),
			record({ run: 2, outcome: "fail", problems: ["/boards/2/tickets has 8 entries, not 7"] }),
			record({ run: 3, outcome: "error", problems: ["API Error: 529 Overloaded"] }),
		]);

		expect(summary).toContain("**1 of 2 runs passed: 50%** (95% interval 9% to 91%), for 0.150 USD.");
		expect(summary).toContain("1 run ended in an error and doesn't count.");
	});

	it("shows the average run of every task, and nothing for a task that never ran", () => {
		const summary = renderSummary(run, [
			record({ run: 1, calls: 2, read: 1_000, seconds: 8 }),
			record({ run: 2, calls: 5, read: 3_501, seconds: 11, patches: 2 }),
		]);

		expect(summary).toContain("| `open-high` | question | 0 of 0 | | | | | | |");
		expect(summary).toContain(
			"| `stale-delete` | someone else edits | 2 of 2 | 3.5 | 0 | 2,251 | 2 of 3 | 9.5 | 0.050 |",
		);
	});

	it("lists what went wrong, with the transcript", () => {
		const summary = renderSummary(run, [
			record({ run: 2, outcome: "fail", problems: ["/boards/2/tickets has 8 entries, not 7", "gave no answer"] }),
			record({ run: 3, outcome: "error", problems: ["API Error: 529 Overloaded"] }),
		]);

		expect(summary).toContain(
			"- `stale-delete`, run 2, failed ([transcript](transcripts/stale-delete-claude-opus-5-6-1.jsonl)): /boards/2/tickets has 8 entries, not 7; gave no answer",
		);
		expect(summary).toContain("- `stale-delete`, run 3, ended in an error");
	});
});
