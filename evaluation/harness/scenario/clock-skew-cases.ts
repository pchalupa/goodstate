/** A scenario-14 case: the scenario id and A's signed clock skew in ms. */
export interface ClockSkewCase {
	scenario: "14a" | "14b" | "14c";
	skewMs: number;
}

/** The skew sizes of scenario 14 in ms: 2 minutes, then 1 hour. */
export const skewSizesMs = [120_000, 3_600_000];

/** Title of the guard test that checks Playwright's clock fakes `Date` only. */
export const clockGuardTitle = "skew applies to Date only";

/** Every scenario-14 case in run order: 14a, 14b and 14c (A's clock slow) for each skew size. */
export const clockSkewCases: ClockSkewCase[] = skewSizesMs.flatMap((size) => [
	{ scenario: "14a", skewMs: size },
	{ scenario: "14b", skewMs: size },
	{ scenario: "14c", skewMs: -size },
]);

/** Names a case's test, such as `14c, A's clock 120000 ms slow`. */
export function clockSkewTitle({ scenario, skewMs }: ClockSkewCase): string {
	let direction = "fast";

	if (skewMs < 0) direction = "slow";

	return `${scenario}, A's clock ${Math.abs(skewMs)} ms ${direction}`;
}
