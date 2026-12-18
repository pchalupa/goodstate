import type { Page } from "@playwright/test";

/** Load marks on the document's `performance.now()` clock, how many elements matched the count selector at the end mark, and the time the probe's own observer callbacks took before the end mark. */
export interface LoadMarks {
	end: number | null;
	frameEnd: number | null;
	counted: number | null;
	observerMs: number;
}

/** What a load probe waits for: an element matching `selector` whose trimmed text equals `text`, counting `countSelector` matches when it appears. */
export interface LoadTarget {
	selector: string;
	text: string;
	countSelector: string;
}

/** The console message a load probe logs once it has recorded the frame after its end mark. */
export const loadSentinel = "evaluation-load:end";

declare global {
	interface Window {
		evaluationLoad?: LoadMarks;
	}
}

/** Adds an init script that marks, in every later document of the page, when an element matching `selector` first shows exactly `text`, and the next animation frame, then logs `loadSentinel`. */
export async function installLoadProbe(page: Page, target: LoadTarget): Promise<void> {
	await page.addInitScript(
		({ selector, text, countSelector, sentinel }: LoadTarget & { sentinel: string }) => {
			const marks: LoadMarks = { end: null, frameEnd: null, counted: null, observerMs: 0 };
			const observer = new MutationObserver(() => {
				const now = performance.now();
				const shown = Array.from(document.querySelectorAll(selector)).some(
					(element) => element.textContent.trim() === text,
				);

				if (shown) {
					observer.disconnect();
					marks.end = now;
					marks.counted = document.querySelectorAll(countSelector).length;
					requestAnimationFrame(() => {
						marks.frameEnd = performance.now();
						console.debug(sentinel);
					});
				} else {
					marks.observerMs += performance.now() - now;
				}
			});

			window.evaluationLoad = marks;
			observer.observe(document, { subtree: true, childList: true, characterData: true });
		},
		{ ...target, sentinel: loadSentinel },
	);
}

/** Reads the current document's load marks, waiting one frame when the end is marked but its frame has not run yet; null before the probe has started. */
export async function readLoadMarks(page: Page): Promise<LoadMarks | null> {
	return page.evaluate(async () => {
		const marks = window.evaluationLoad;
		let read: LoadMarks | null = null;

		if (marks) {
			if (typeof marks.end === "number" && marks.frameEnd === null) {
				await new Promise((resolve) => requestAnimationFrame(resolve));
			}

			read = { end: marks.end, frameEnd: marks.frameEnd, counted: marks.counted, observerMs: marks.observerMs };
		}

		return read;
	});
}
