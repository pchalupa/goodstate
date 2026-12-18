/** Descriptive statistics for one series of timing samples. */
export interface SampleSummary {
	n: number;
	missing: number;
	median: number;
	min: number;
	max: number;
	p90: number;
	p95: number;
}

/** Summarises the samples that arrived and reports the missing count separately. */
export function summarizeSamples(values: number[], missing: number): SampleSummary {
	const sorted = values.toSorted((a, b) => a - b);
	const n = sorted.length;
	let summary: SampleSummary;

	if (n === 0) {
		summary = {
			n,
			missing,
			median: NaN,
			min: NaN,
			max: NaN,
			p90: NaN,
			p95: NaN,
		};
	} else {
		const percentile = (p: number): number => sorted[Math.ceil((p * n) / 100) - 1] ?? NaN;
		const middle = Math.floor(n / 2);
		let median = sorted[middle] ?? NaN;

		if (n % 2 === 0) median = ((sorted[middle - 1] ?? NaN) + median) / 2;

		summary = {
			n,
			missing,
			median,
			min: sorted[0] ?? NaN,
			max: sorted[n - 1] ?? NaN,
			p90: percentile(90),
			p95: percentile(95),
		};
	}

	return summary;
}
