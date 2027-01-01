import type { EvalRecord, EvalRun } from "./records.ts";
import { findTask } from "./tasks.ts";

const headings = ["Task", "Kind", "Passed", "Calls", "Refused", "Read", "Guarded", "Seconds", "USD"];

/** Returns the 95% Wilson interval of a pass rate, which is honest about a small number of runs. */
export function passInterval(passed: number, total: number): [number, number] {
	if (total === 0) return [0, 1];

	const z = 1.96;
	const rate = passed / total;
	const center = rate + z ** 2 / (2 * total);
	const spread = z * Math.sqrt((rate * (1 - rate)) / total + z ** 2 / (4 * total ** 2));
	const scale = 1 + z ** 2 / total;

	return [Math.max(0, (center - spread) / scale), Math.min(1, (center + spread) / scale)];
}

const percent = (share: number) => `${Math.round(share * 100)}%`;
const total = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0);
const count = (value: number) => value.toLocaleString("en", { maximumFractionDigits: 1 });
const row = (cells: readonly string[]) => `|${cells.map((cell) => ` ${cell}`.trimEnd()).join(" |")} |`;

/** Writes `summary.md`: what was measured, then a pass rate, a table and the problems of each model. */
export function renderSummary(run: EvalRun, records: readonly EvalRecord[]): string {
	let source = `commit ${run.commit.slice(0, 8)}`;

	if (run.branch !== "") source += ` (${run.branch})`;

	if (!run.clean) source += " with uncommitted changes";

	const lines = [
		"# MCP server evals",
		"",
		`Claude Code ${run.claudeCode} on ${source}, started ${run.startedAt}.`,
		"",
		"Calls, refused calls, characters read and seconds are the average of a task's runs. Guarded counts the patches with an index that have a `test`.",
	];

	for (const model of run.models) {
		const all = records.filter((record) => record.model === model);
		const counted = all.filter(({ outcome }) => outcome !== "error");
		const passed = counted.filter(({ outcome }) => outcome === "pass").length;
		const errors = all.length - counted.length;
		const [low, high] = passInterval(passed, counted.length);
		const cost = total(all.map(({ costUsd }) => costUsd)).toFixed(3);
		const wrong = all.filter(({ outcome }) => outcome !== "pass");

		lines.push("", `## ${model}`, "");

		if (counted.length > 0) {
			lines.push(
				`**${passed} of ${counted.length} runs passed: ${percent(passed / counted.length)}** (95% interval ${percent(low)} to ${percent(high)}), for ${cost} USD.`,
			);
		} else {
			lines.push("No run finished.");
		}

		if (errors === 1) lines.push("", "1 run ended in an error and doesn't count.");
		else if (errors > 1) lines.push("", `${errors} runs ended in an error and don't count.`);

		lines.push("", row(headings), row(headings.map(() => "---")));

		for (const id of run.tasks) {
			const runs = counted.filter(({ task }) => task === id);
			const done = runs.filter(({ outcome }) => outcome === "pass").length;
			const cells = [`\`${id}\``, findTask(id).group, `${done} of ${runs.length}`];

			if (runs.length > 0) {
				const average = (value: (record: EvalRecord) => number) => total(runs.map(value)) / runs.length;
				const patches = total(runs.map((record) => record.patches));
				let guarded = "";

				if (patches > 0) guarded = `${total(runs.map((record) => record.guarded))} of ${patches}`;

				cells.push(
					count(average(({ calls }) => calls)),
					count(average(({ refused }) => refused)),
					count(Math.round(average(({ read }) => read))),
					guarded,
					count(average(({ seconds }) => seconds)),
					average(({ costUsd }) => costUsd).toFixed(3),
				);
			} else {
				cells.push("", "", "", "", "", "");
			}

			lines.push(row(cells));
		}

		if (wrong.length > 0) lines.push("", "### What went wrong", "");

		for (const { task, run: number, outcome, problems, transcript } of wrong) {
			let ending = "failed";
			let link = "";

			if (outcome === "error") ending = "ended in an error";

			if (transcript !== "") link = ` ([transcript](${transcript}))`;

			lines.push(`- \`${task}\`, run ${number}, ${ending}${link}: ${problems.join("; ")}`);
		}
	}

	return `${lines.join("\n")}\n`;
}
