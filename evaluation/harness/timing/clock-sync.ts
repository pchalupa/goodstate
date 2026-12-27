import { performance } from "node:perf_hooks";

import type { Page } from "@playwright/test";

/** Offset of a page's clock to the Node runner's. */
export interface ClockOffset {
	/** Amount to subtract from the page's `performance.now()` to get the runner's. */
	offsetMs: number;
	/** Bound on the error of `offsetMs`, half the round trip of its exchange. */
	errorMs: number;
}

/** Estimates the clock offset of a page's current document NTP-style, from the fastest of `exchanges` round trips. */
export async function estimateOffset(page: Page, exchanges = 20): Promise<ClockOffset> {
	if (exchanges < 1) throw new Error("estimateOffset needs at least one exchange");

	let best: { offsetMs: number; roundTripMs: number } | null = null;

	for (let exchange = 0; exchange < exchanges; exchange++) {
		const sentAt = performance.now();
		const pageAt = await page.evaluate(() => performance.now());
		const receivedAt = performance.now();
		const roundTripMs = receivedAt - sentAt;

		if (best === null || roundTripMs < best.roundTripMs) {
			best = { offsetMs: pageAt - (sentAt + receivedAt) / 2, roundTripMs };
		}
	}

	if (best === null) throw new Error("estimateOffset made no exchange");

	return { offsetMs: best.offsetMs, errorMs: best.roundTripMs / 2 };
}
