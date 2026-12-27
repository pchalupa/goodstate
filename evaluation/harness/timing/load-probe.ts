import type { Page } from "@playwright/test";

/** What a load probe recorded, with times on the document's `performance.now()` clock. */
export interface LoadMarks {
	/** When the target first showed, or `null` until it does. */
	end: number | null;
	/** Next animation frame after `end`, or `null` until it runs. */
	frameEnd: number | null;
	/** Number of elements matching the count selector at `end`, or `null` until then. */
	counted: number | null;
	/** Time the probe's own observer callbacks took before `end`. */
	observerMs: number;
}

/** What a load probe waits for. */
export interface LoadTarget {
	selector: string;
	/** Text an element matching `selector` must show exactly, ignoring surrounding whitespace. */
	text: string;
	/** Selector whose matches are counted when the target shows. */
	countSelector: string;
}

/** The console message a load probe logs once it has recorded the frame after its end mark. */
export const loadSentinel = "evaluation-load:end";

declare global {
	interface Window {
		evaluationLoad?: LoadMarks;
	}
}

/** Adds an init script that records `target`'s load marks in every later document, then logs {@link loadSentinel}. */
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

/** Reads the current document's load marks after any pending end frame, or `null` before the probe started. */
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
