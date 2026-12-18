import { describe, expect, it } from "vitest";

import type { FunctionalRecord, RunEnvironment, TimingRecord } from "../results/records";
import { loadBrandAssets } from "./brand-assets";
import { renderSummaryHtml } from "./summary-html";

const assets = {
	tokens: ":root { --gs-color-bg: tokens; }",
	wordmark: "<svg>wordmark</svg>",
	statusGlyphs: "Zm9udA==",
};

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

const functional = (overrides: Partial<FunctionalRecord>): FunctionalRecord => ({
	...header,
	kind: "functional",
	scenario: "1",
	expected: {},
	observed: {},
	verdicts: [{ name: "converged", pass: true }],
	outcome: "pass",
	error: null,
	trace: null,
	...overrides,
});

const timing: TimingRecord = {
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
};

describe("renderSummaryHtml", () => {
	it("inlines the design tokens, the wordmark and the status glyph font", () => {
		const html = renderSummaryHtml(assets, run, []);

		expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
		expect(html).toContain(assets.tokens);
		expect(html).toContain(assets.wordmark);
		expect(html).toContain("data:font/woff2;base64,Zm9udA==");
	});

	it("loads the brand assets from the repository", () => {
		const loaded = loadBrandAssets();

		expect(loaded.tokens).toContain("--gs-color-bg");
		expect(loaded.wordmark).toContain('fill="currentColor"');
		expect(loaded.wordmark).toContain('aria-label="Goodstate"');
		expect(loaded.statusGlyphs.length).toBeGreaterThan(0);
	});

	it("shows the flags of an unciteable run as glyph and words", () => {
		const html = renderSummaryHtml(assets, { ...run, branch: "feature" }, []);

		expect(html).toContain("<strong>Not a reportable run:</strong> not on the main branch");
		expect(html).toContain("Flags · 1");
	});

	it("leaves the flags out for a clean run on main", () => {
		expect(renderSummaryHtml(assets, run, [])).not.toContain('class="flags"');
	});

	it("escapes recorded text", () => {
		const html = renderSummaryHtml(assets, run, [functional({ outcome: "fail", error: "<script>alert(1)</script>" })]);

		expect(html).not.toContain("<script>alert(1)</script>");
		expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
	});

	it("writes each verdict as glyph, word and color", () => {
		const html = renderSummaryHtml(assets, run, [
			functional({ verdicts: [{ name: "ordered", pass: false }], outcome: "fail" }),
		]);

		expect(html).toContain(
			'<span class="status tone-fail"><span class="status-label">ordered</span> <span aria-hidden="true">×</span> fail</span>',
		);
	});

	it("folds a long expected or observed value behind its length", () => {
		const observed = { A: { titles: Array.from({ length: 40 }, (_, index) => `ticket ${index}`) } };
		const html = renderSummaryHtml(assets, run, [functional({ observed })]);

		expect(html).toMatch(/<details><summary>.*chars<\/summary><pre><code>\{\n {2}&quot;A&quot;/);
	});

	it("right-aligns the columns that hold only numbers", () => {
		const html = renderSummaryHtml(assets, run, [timing]);

		expect(html).toContain('<th scope="col" class="number">Median ms</th>');
		expect(html).toContain('<th scope="col">Series</th>');
	});

	it("counts the headline outcomes", () => {
		const html = renderSummaryHtml(assets, run, [functional({}), functional({ outcome: "fail" })], [], {
			total: 3,
			passed: 3,
			notPassed: [],
		});

		expect(html).toContain(
			'Tests passed</dt><dd><span class="readout-value">3 <span class="readout-total">of 3</span>',
		);
		expect(html).toContain("1 failed");
	});
});
