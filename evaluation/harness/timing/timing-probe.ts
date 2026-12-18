import type { Locator, Page } from "@playwright/test";

/** In-page start and end marks on the page's `performance.now()` clock. */
export interface TimingMarks {
	start: number | null;
	end: number | null;
	frameEnd: number | null;
}

/** The probe each page defines as `window.evaluationProbe`. */
interface EvaluationProbe extends TimingMarks {
	armStart(eventType: string): void;
	armEnd(selector: string, text: string): void;
}

declare global {
	interface Window {
		evaluationProbe?: EvaluationProbe;
	}
}

/** Pages whose timing probe is installed, so a restarted device can install it again. */
const probedPages = new WeakSet<Page>();

/** The console message a probe logs once it has recorded the frame after its end mark. */
export const endSentinel = "evaluation-probe:end";

/** Defines `window.evaluationProbe` once per document, logging `sentinel` after each end frame; runs in the page, so it uses no outside bindings. */
function defineProbe(sentinel: string): void {
	const maxDescendants = 500;
	let disarmStart = () => {};
	let disarmEnd = () => {};
	const contains = (element: Element, text: string) =>
		element.getAttribute("aria-label")?.includes(text) === true ||
		Array.from(element.querySelectorAll("[aria-label]")).some(
			(child) => child.getAttribute("aria-label")?.includes(text) === true,
		) ||
		element.textContent.includes(text);
	const probe: EvaluationProbe = {
		start: null,
		end: null,
		frameEnd: null,
		armStart(eventType) {
			disarmStart();
			probe.start = null;

			const listener = () => {
				probe.start = performance.now();
				disarmStart();
			};

			window.addEventListener(eventType, listener, { capture: true });
			disarmStart = () => window.removeEventListener(eventType, listener, { capture: true });
		},
		armEnd(selector, text) {
			disarmEnd();
			probe.end = null;
			probe.frameEnd = null;

			const matches = document.querySelectorAll(selector);
			const element = matches.item(0);

			if (element === null || matches.length > 1) {
				throw new Error(`${selector} must match exactly one element, matched ${matches.length}`);
			}

			if (element.getElementsByTagName("*").length > maxDescendants) {
				throw new Error(`${selector} has over ${maxDescendants} descendants; arm on a narrower element`);
			}

			if (contains(element, text)) throw new Error(`${selector} already contains ${text}`);

			let frame: number | null = null;
			const observer = new MutationObserver(() => {
				const now = performance.now();

				if (contains(element, text)) {
					observer.disconnect();
					probe.end = now;
					frame = requestAnimationFrame(() => {
						frame = null;
						probe.frameEnd = performance.now();
						console.debug(sentinel);
					});
				}
			});

			observer.observe(element, {
				subtree: true,
				childList: true,
				characterData: true,
				attributes: true,
				attributeFilter: ["aria-label"],
			});
			disarmEnd = () => {
				observer.disconnect();

				if (typeof frame === "number") cancelAnimationFrame(frame);
			};
		},
	};

	if (window.evaluationProbe === undefined) window.evaluationProbe = probe;
}

/** Adds an init script that defines `window.evaluationProbe` in every document of the page, including the current one. */
export async function installTimingProbe(page: Page): Promise<void> {
	await page.addInitScript(defineProbe, endSentinel);
	probedPages.add(page);

	const hasDocument = page.url() !== "about:blank";

	if (hasDocument) await page.evaluate(defineProbe, endSentinel);
}

/** Tells whether `installTimingProbe` ran on the page. */
export function hasTimingProbe(page: Page): boolean {
	return probedPages.has(page);
}

/** Records `performance.now()` when a mutation makes the one small element matching `selector` contain `text` in its text or an `aria-label`, and again at the next animation frame. */
export async function armEnd(page: Page, selector: string, text: string): Promise<void> {
	await page.evaluate(
		([target, expected]) => {
			if (window.evaluationProbe === undefined) throw new Error("Timing probe is not installed");

			window.evaluationProbe.armEnd(target, expected);
		},
		[selector, text],
	);
}

/** Reads the marks on the current document's clock, waiting one frame when the end is marked but its frame has not run yet; convert them with an offset estimated for this same document. */
export async function readMarks(page: Page): Promise<TimingMarks> {
	return page.evaluate(async () => {
		const probe = window.evaluationProbe;

		if (probe === undefined) throw new Error("Timing probe is not installed");

		if (typeof probe.end === "number" && probe.frameEnd === null) {
			await new Promise((resolve) => requestAnimationFrame(resolve));
		}

		return { start: probe.start, end: probe.end, frameEnd: probe.frameEnd };
	});
}

/** A select option's settled box in page coordinates. */
export interface OptionBox {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Opens a select and returns the option's box once it has settled, without committing anything. */
export async function openOption(combobox: Locator, option: string): Promise<OptionBox> {
	await combobox.click();

	const target = combobox.page().getByRole("option", { name: option, exact: true });

	await target.waitFor();

	let box = await target.boundingBox();
	let settled: OptionBox | null = null;

	for (let attempt = 0; attempt < 40 && settled === null; attempt++) {
		await target.page().waitForTimeout(50);

		const next = await target.boundingBox();

		if (box && next && JSON.stringify(box) === JSON.stringify(next)) settled = next;

		box = next;
	}

	if (settled === null) throw new Error("Element did not settle within 2 s");

	return settled;
}

/** Arms the start on `pointerup`, calls `beforeCommit`, then commits the open option with raw mouse input only, so nothing is evaluated in the page after the start. */
export async function commitOption(page: Page, box: OptionBox, beforeCommit: () => void = () => {}): Promise<void> {
	await page.evaluate(() => {
		if (window.evaluationProbe === undefined) throw new Error("Timing probe is not installed");

		window.evaluationProbe.armStart("pointerup");
	});
	beforeCommit();
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** Opens a select, waits until the option has settled, then commits it with a timed start. */
export async function chooseTimed(
	combobox: Locator,
	option: string,
	beforeCommit: () => void = () => {},
): Promise<void> {
	const box = await openOption(combobox, option);

	await commitOption(combobox.page(), box, beforeCommit);
}

/** Starts waiting for the page's next console message equal to `sentinel`, so nothing is evaluated in the page meanwhile; resolves true when it arrives within `timeoutMs`, false otherwise. */
export async function waitForSentinel(page: Page, sentinel: string, timeoutMs: number): Promise<boolean> {
	let arrived: boolean;

	try {
		await page.waitForEvent("console", { predicate: (message) => message.text() === sentinel, timeout: timeoutMs });
		arrived = true;
	} catch {
		arrived = false;
	}

	return arrived;
}
