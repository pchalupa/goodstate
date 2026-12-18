import { performance } from "node:perf_hooks";

import type { Page } from "@playwright/test";

/** Offset of a page's clock to the Node runner's: Node time is page `performance.now()` minus `offsetMs`, within `errorMs`. */
export interface ClockOffset {
	offsetMs: number;
	errorMs: number;
}

/** Estimates a page's clock offset NTP-style, keeping the exchange with the smallest round trip and half of it as the error bound; valid for the current document only, so estimate again after a navigation, reload or restart. */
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
