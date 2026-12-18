import { isString } from "@goodstate/guards/is-string";

import type { EvaluationRecord, RunEnvironment } from "../results/records";
import { type Block, type Cell, type Flag, type Status, type Text, buildSummary } from "./summary-document.ts";
import type { TestReport } from "./test-report.ts";

/** Writes an outcome as `label: word`, or just the word. */
function statusText(status: Status): string {
	let written: string;

	if (status.label === null) {
		written = status.word;
	} else {
		written = `${status.label}: ${status.word}`;
	}

	return written;
}

/** Writes a cell as plain text. */
function cellText(cell: Cell): string {
	let written: string;

	if (isString(cell)) {
		written = cell;
	} else if ("code" in cell) {
		written = cell.code;
	} else {
		written = cell.statuses.map(statusText).join(", ");
	}

	return written;
}

/** Writes text with inline code. */
function inline(text: Text): string {
	return text
		.map((part) => {
			let written: string;

			if (isString(part)) {
				written = part;
			} else {
				written = `\`${part.code}\``;
			}

			return written;
		})
		.join("");
}

/** Renders a markdown table. */
function table(headers: string[], rows: Cell[][]): string {
	const lines = [`| ${headers.join(" | ")} |`, `| ${headers.map(() => "---").join(" | ")} |`];

	for (const row of rows) {
		lines.push(
			`| ${row
				.map(cellText)
				.map((value) => value.replaceAll("|", "\\|").replaceAll("\n", " "))
				.join(" | ")} |`,
		);
	}

	return lines.join("\n");
}

/** Renders a block. */
function block(content: Block): string {
	let rendered: string;

	switch (content.kind) {
		case "text":
			rendered = inline(content.text);
			break;
		case "table":
			rendered = table(content.headers, content.rows);
			break;
		case "subsection":
			rendered = `### ${content.title}\n\n${content.blocks.map(block).join("\n\n")}`;
			break;
	}

	return rendered;
}

/** Renders a flag: a titled one as a callout, others as list items. */
function flag(content: Flag): string {
	let rendered: string;

	if (content.title === null) {
		rendered = `- ${content.text}`;
	} else {
		rendered = `> **${content.title}** ${content.text}`;
	}

	return rendered;
}

/** Renders `summary.md` for a run; `report` is undefined for a run without a Playwright report and null when it is missing. */
export function renderSummary(
	run: RunEnvironment,
	records: EvaluationRecord[],
	notes: string[] = [],
	report?: TestReport | null,
): string {
	const summary = buildSummary(run, records, notes, report);
	const sections: string[] = [];

	if (summary.flags.length > 0) sections.push(summary.flags.map(flag).join("\n"));

	sections.push(`# Evaluation run ${summary.runId}`);

	for (const section of summary.sections) {
		sections.push(`## ${section.title}\n\n${section.blocks.map(block).join("\n\n")}`);
	}

	return `${sections.join("\n\n")}\n`;
}
