import { describe, expect, it } from "vitest";

import { summarizeSamples } from "./statistics";

describe("summarizeSamples", () => {
	const values = Array.from({ length: 100 }, (_, index) => index + 1);

	it("averages the middle pair for the median and uses nearest ranks for p90 and p95", () => {
		expect(summarizeSamples(values, 3)).toStrictEqual({
			n: 100,
			missing: 3,
			median: 50.5,
			min: 1,
			max: 100,
			p90: 90,
			p95: 95,
		});
	});

	it("sorts the samples before ranking", () => {
		expect(summarizeSamples(values.toReversed(), 0).median).toBe(50.5);
	});

	it("uses the middle value for an odd count", () => {
		expect(summarizeSamples([5, 1, 3], 0).median).toBe(3);
	});

	it("uses the second largest observation for p95 with 30 trials", () => {
		const summary = summarizeSamples(values.slice(0, 30).toReversed(), 0);

		expect(summary.median).toBe(15.5);
		expect(summary.p95).toBe(29);
	});

	it("reports an empty series without statistics", () => {
		const summary = summarizeSamples([], 5);

		expect(summary.n).toBe(0);
		expect(summary.missing).toBe(5);
		expect(summary.median).toBeNaN();
		expect(summary.p95).toBeNaN();
	});

	it("computes statistics over arrived samples only", () => {
		const summary = summarizeSamples([10, 20, 30], 7);

		expect(summary.n).toBe(3);
		expect(summary.missing).toBe(7);
		expect(summary.median).toBe(20);
	});
});
