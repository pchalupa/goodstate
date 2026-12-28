/** Descriptive statistics for one series of samples, `NaN` when none arrived. */
export interface SampleSummary {
	/** Number of samples that arrived. */
	n: number;
	missing: number;
	median: number;
	min: number;
	max: number;
	/** Nearest-rank 90th percentile. */
	p90: number;
	/** Nearest-rank 95th percentile. */
	p95: number;
}

/** Summarizes the samples that arrived and reports the missing count separately. */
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
