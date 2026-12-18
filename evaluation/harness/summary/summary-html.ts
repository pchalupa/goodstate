import { isString } from "@goodstate/guards/is-string";

import type { EvaluationRecord, RunEnvironment } from "../results/records";
import type { BrandAssets } from "./brand-assets.ts";
import {
	type Block,
	type Cell,
	type Flag,
	type Readout,
	type Section,
	type Status,
	type Text,
	type Tone,
	buildSummary,
} from "./summary-document.ts";
import type { TestReport } from "./test-report.ts";

const FONTS =
	"https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500&family=Michroma&display=swap";

const GLYPHS: Record<Tone, string> = { pass: "●", fail: "×", caution: "◐" };

const LONG_CODE = 120;

const NUMBER = /^-?\d+(\.\d+)?$/;

const STYLES = `
:root {
	--gs-font-mono: "Goodstate Status Glyphs", "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
}

*, *::before, *::after { box-sizing: border-box; }

html { scroll-padding-top: 96px; }

body {
	margin: 0;
	background: var(--gs-color-bg);
	color: var(--gs-color-text);
	font: 400 var(--gs-text-body) / 1.55 var(--gs-font-sans);
	-webkit-font-smoothing: antialiased;
}

a { color: inherit; }

:focus-visible { outline: 2px solid var(--gs-color-focus); outline-offset: 2px; }

.label, .masthead a, th, .section-title, .readout dt, .status, footer {
	font-family: var(--gs-font-mono);
	font-weight: 500;
	font-size: var(--gs-text-label);
	letter-spacing: var(--gs-tracking-label);
	text-transform: uppercase;
}

.masthead {
	position: sticky;
	top: 0;
	z-index: 1;
	background: var(--gs-color-bg);
	border-bottom: 1px solid var(--gs-color-border);
}

.masthead-inner, main, footer { max-width: 1440px; margin: 0 auto; padding-inline: 40px; }

.masthead-inner { display: flex; flex-wrap: wrap; align-items: center; column-gap: 40px; }

.wordmark { display: block; width: 180px; height: auto; margin-block: 16px; color: var(--gs-color-text); }

.masthead ul { display: flex; flex-wrap: wrap; column-gap: 24px; margin: 0; padding: 0; list-style: none; }

.masthead a {
	display: block;
	padding: 20px 0 18px;
	border-bottom: 2px solid transparent;
	color: var(--gs-color-label);
	text-decoration: none;
	transition: color var(--gs-duration), border-color var(--gs-duration);
}

.masthead a:hover { color: var(--gs-color-text); }

.masthead a[aria-current] { color: var(--gs-color-text); border-bottom-color: var(--gs-color-accent); }

main { padding-block: 56px 64px; }

.eyebrow { margin: 0 0 16px; color: var(--gs-color-accent-text); }

h1 {
	margin: 0;
	font: 400 var(--gs-text-display) / 1.2 var(--gs-font-display);
	letter-spacing: var(--gs-tracking-headline);
}

.run-id {
	margin: 12px 0 0;
	font: 400 var(--gs-text-small) / 1.5 var(--gs-font-mono);
	color: var(--gs-color-text-muted);
	font-variant-numeric: tabular-nums;
	overflow-wrap: anywhere;
}

.flags { margin-top: 40px; padding: 16px 20px; background: var(--gs-color-bg-sunken); }

.flags .label { margin: 0 0 8px; color: var(--gs-color-label); }

.flags ul { margin: 0; padding: 0; list-style: none; }

.flags li { display: flex; gap: 12px; padding: 8px 0; font-size: var(--gs-text-small); border-top: 1px solid var(--gs-color-border); }

.flags li:first-child { border-top: 0; }

.flags .glyph { flex: none; width: 1ch; font-family: var(--gs-font-mono); }

.flag-blocking .glyph, .flag-blocking strong { color: var(--gs-status-error); }

.flag-blocking strong { font-weight: 500; }

.flag-note .glyph { color: var(--gs-status-disconnected); }

.readouts {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
	margin: 40px 0 0;
	border-top: 1px solid var(--gs-color-border-strong);
}

.readout { padding: 16px 24px 16px 0; border-bottom: 1px solid var(--gs-color-border); }

.readout + .readout { padding-left: 24px; border-left: 1px solid var(--gs-color-border); }

.readout dt { color: var(--gs-color-label); }

.readout dd { margin: 0; }

.readout-value {
	display: block;
	margin-top: 8px;
	font: 400 2rem / 1.2 var(--gs-font-mono);
	font-variant-numeric: tabular-nums;
}

.readout-total { font-size: var(--gs-text-body); color: var(--gs-color-text-muted); }

.readout .status { display: block; margin-top: 4px; }

section { margin-top: 56px; padding-top: 16px; border-top: 1px solid var(--gs-color-border-strong); }

.section-title { margin: 0 0 16px; font-size: 0.8125rem; }

.section-number { color: var(--gs-color-accent-text); }

h3 { margin: 32px 0 8px; font: 500 var(--gs-text-h3) / 1.4 var(--gs-font-sans); }

section p { margin: 0 0 16px; max-width: 72ch; }

.table-wrap { overflow-x: auto; margin-bottom: 16px; }

table { width: 100%; border-collapse: collapse; font-size: var(--gs-text-small); font-variant-numeric: tabular-nums; }

th {
	padding: 8px 12px;
	border-bottom: 1px solid var(--gs-color-border-strong);
	color: var(--gs-color-label);
	text-align: left;
	vertical-align: bottom;
	font-weight: 500;
	line-height: 1.4;
}

td { padding: 8px 12px; border-bottom: 1px solid var(--gs-color-border); vertical-align: top; }

th:first-child, td:first-child { padding-left: 0; }

tbody tr { transition: background-color var(--gs-duration); }

tbody tr:hover { background: var(--gs-color-bg-sunken); }

tbody th {
	padding-left: 0;
	border-bottom: 1px solid var(--gs-color-border);
	vertical-align: top;
	white-space: nowrap;
}

.number { text-align: right; font-family: var(--gs-font-mono); white-space: nowrap; }

code { font-family: var(--gs-font-mono); font-size: 0.8125rem; overflow-wrap: anywhere; }

p code { padding: 1px 4px; border-radius: var(--gs-radius-xs); background: var(--gs-color-bg-sunken); }

details summary { cursor: pointer; color: var(--gs-color-label); font-family: var(--gs-font-mono); font-size: 0.8125rem; }

details summary:hover { color: var(--gs-color-text); }

pre {
	margin: 8px 0 0;
	padding: 20px;
	max-width: 64ch;
	max-height: 480px;
	overflow: auto;
	background: var(--gs-panel-bg);
	color: var(--gs-panel-text);
	font: 400 0.8125rem / 1.6 var(--gs-font-mono);
}

.status { white-space: nowrap; }

.statuses { display: flex; flex-direction: column; gap: 2px; }

.tone-pass { color: var(--gs-status-connected); }

.tone-fail { color: var(--gs-status-error); }

.tone-caution { color: var(--gs-status-disconnected); }

.status-label { color: var(--gs-color-text); text-transform: none; letter-spacing: 0; font-weight: 400; }

footer { padding-block: 24px 40px; color: var(--gs-color-text-muted); border-top: 1px solid var(--gs-color-border); }

@media (max-width: 720px) {
	.masthead { position: static; }
	.masthead-inner, main, footer { padding-inline: 20px; }
	.readout + .readout { padding-left: 0; border-left: 0; }
}

@media print {
	:root { color-scheme: light; }
	.masthead { position: static; }
	.masthead ul { display: none; }
	.table-wrap { overflow: visible; }
	tbody tr:hover { background: none; }
}
`;

const SCRIPT = `
const links = [...document.querySelectorAll(".masthead a")];
const observer = new IntersectionObserver((entries) => {
	for (const entry of entries) {
		if (entry.isIntersecting) {
			for (const link of links) {
				if (link.hash === "#" + entry.target.id) link.setAttribute("aria-current", "true");
				else link.removeAttribute("aria-current");
			}
		}
	}
}, { rootMargin: "-20% 0px -70% 0px" });
for (const section of document.querySelectorAll("main section[id]")) observer.observe(section);
`;

/** Escapes text for HTML content and attributes. */
function escape(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
}

/** Renders an outcome as glyph, word and color. */
function status(content: Status): string {
	let label = "";

	if (isString(content.label)) label = `<span class="status-label">${escape(content.label)}</span> `;

	return `<span class="status tone-${content.tone}">${label}<span aria-hidden="true">${GLYPHS[content.tone]}</span> ${escape(content.word)}</span>`;
}

/** Pretty-prints JSON, or returns the text unchanged. */
function pretty(value: string): string {
	let printed: string;

	try {
		printed = JSON.stringify(JSON.parse(value), null, 2);
	} catch {
		printed = value;
	}

	return printed;
}

/** Renders a code value, folding a long one behind its length. */
function code(value: string): string {
	let rendered: string;

	if (value.length <= LONG_CODE) {
		rendered = `<code>${escape(value)}</code>`;
	} else {
		const preview = escape(value.slice(0, 48));

		rendered = `<details><summary><code>${preview}…</code> ${value.length.toLocaleString("en-US")} chars</summary><pre><code>${escape(pretty(value))}</code></pre></details>`;
	}

	return rendered;
}

/** Renders a table cell's content. */
function cellContent(cell: Cell): string {
	let rendered: string;

	if (isString(cell)) {
		rendered = escape(cell);
	} else if ("code" in cell) {
		rendered = code(cell.code);
	} else if (cell.statuses.length === 1) {
		rendered = cell.statuses.map(status).join("");
	} else {
		rendered = `<span class="statuses">${cell.statuses.map(status).join("")}</span>`;
	}

	return rendered;
}

/** Renders text with inline code. */
function inline(text: Text): string {
	return text
		.map((part) => {
			let rendered: string;

			if (isString(part)) {
				rendered = escape(part);
			} else {
				rendered = `<code>${escape(part.code)}</code>`;
			}

			return rendered;
		})
		.join("");
}

/** Renders a table, right-aligning the columns after the first, which names the row, that hold only numbers. */
function table(headers: string[], rows: Cell[][], keyed: boolean): string {
	const numeric = headers.map((_, column) => {
		let isNumeric = false;

		if (column > 0) {
			const cells = rows
				.map((row) => row[column] ?? "")
				.filter((cell) => typeof cell !== "string" || (cell !== "" && cell !== "n/a" && cell !== "none"));

			isNumeric = cells.length > 0 && cells.every((cell) => isString(cell) && NUMBER.test(cell));
		}

		return isNumeric;
	});
	const align = (column: number): string => {
		let attribute = "";

		if (numeric[column] === true) attribute = ' class="number"';

		return attribute;
	};
	const head = headers.map((header, column) => `<th scope="col"${align(column)}>${escape(header)}</th>`).join("");
	const body = rows
		.map((row) => {
			const cells = row.map((cell, column) => {
				let rendered: string;

				if (keyed && column === 0) {
					rendered = `<th scope="row">${cellContent(cell)}</th>`;
				} else {
					rendered = `<td${align(column)}>${cellContent(cell)}</td>`;
				}

				return rendered;
			});

			return `<tr>${cells.join("")}</tr>`;
		})
		.join("\n");

	return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>\n${body}\n</tbody></table></div>`;
}

/** Renders a block. */
function block(content: Block): string {
	let rendered: string;

	switch (content.kind) {
		case "text":
			rendered = `<p>${inline(content.text)}</p>`;
			break;
		case "table":
			rendered = table(content.headers, content.rows, content.keyed);
			break;
		case "subsection":
			rendered = `<h3>${escape(content.title)}</h3>\n${content.blocks.map(block).join("\n")}`;
			break;
	}

	return rendered;
}

/** Renders a section under its numbered mono label. */
function section(content: Section, index: number): string {
	const id = escape(content.id);
	const title = `<h2 class="section-title" id="${id}-title"><span class="section-number">${String(index + 1).padStart(2, "0")}</span> — ${escape(content.title)}</h2>`;

	return `<section id="${id}" aria-labelledby="${id}-title">\n${title}\n${content.blocks.map(block).join("\n")}\n</section>`;
}

/** Renders a flag: a titled one blocks citing the run. */
function flag(content: Flag): string {
	let rendered: string;

	if (content.title === null) {
		rendered = `<li class="flag-note"><span class="glyph" aria-hidden="true">${GLYPHS.caution}</span><span>${escape(content.text)}</span></li>`;
	} else {
		rendered = `<li class="flag-blocking"><span class="glyph" aria-hidden="true">${GLYPHS.fail}</span><span><strong>${escape(content.title)}</strong> ${escape(content.text)}</span></li>`;
	}

	return rendered;
}

/** Renders the flags panel, or nothing for a clean run. */
function flags(content: Flag[]): string {
	let rendered = "";

	if (content.length > 0) {
		rendered = `<aside class="flags" aria-labelledby="flags-title"><p class="label" id="flags-title">Flags · ${content.length}</p><ul>\n${content.map(flag).join("\n")}\n</ul></aside>`;
	}

	return rendered;
}

/** Renders a headline count with its shortfall. */
function readout(content: Readout): string {
	const rest = content.total - content.value;
	let outcome: Status = { label: null, word: "complete", tone: "pass" };

	if (rest > 0) outcome = { label: null, word: `${rest} ${content.shortfall}`, tone: content.shortfallTone };

	return `<div class="readout"><dt>${escape(content.label)}</dt><dd><span class="readout-value">${content.value} <span class="readout-total">of ${content.total}</span></span>${status(outcome)}</dd></div>`;
}

/** Renders the headline counts, or nothing when there are none. */
function readouts(content: Readout[]): string {
	let rendered = "";

	if (content.length > 0) rendered = `<dl class="readouts">${content.map(readout).join("")}</dl>`;

	return rendered;
}

/** Renders `summary.html` for a run in the Goodstate brand; `report` is undefined for a run without a Playwright report and null when it is missing. */
export function renderSummaryHtml(
	assets: BrandAssets,
	run: RunEnvironment,
	records: EvaluationRecord[],
	notes: string[] = [],
	report?: TestReport | null,
): string {
	const summary = buildSummary(run, records, notes, report);
	const navigation = summary.sections
		.map((content) => `<li><a href="#${escape(content.id)}">${escape(content.title)}</a></li>`)
		.join("");
	const glyphFace = `@font-face {
	font-family: "Goodstate Status Glyphs";
	src: url(data:font/woff2;base64,${assets.statusGlyphs}) format("woff2");
	unicode-range: U+00D7, U+2190, U+2192, U+25A0, U+25C6, U+25CB, U+25CF, U+25D0;
}`;

	return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Evaluation run ${escape(summary.runId)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<style>
${glyphFace}
${assets.tokens}
${STYLES}
</style>
</head>
<body>
<header class="masthead"><div class="masthead-inner">
${assets.wordmark}
<nav aria-label="Sections"><ul>${navigation}</ul></nav>
</div></header>
<main>
<p class="label eyebrow">Thesis evaluation</p>
<h1>Evaluation run</h1>
<p class="run-id">${escape(summary.runId)}</p>
${flags(summary.flags)}
${readouts(summary.readouts)}
${summary.sections.map(section).join("\n")}
</main>
<footer>Generated from run.json, records.jsonl and report.json</footer>
<script>${SCRIPT}</script>
</body>
</html>
`;
}
