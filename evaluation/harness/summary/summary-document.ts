import { isString } from "@goodstate/guards/is-string";

import type { ConnectionKind } from "../network/shaping-proxy.ts";
import type {
	EvaluationRecord,
	FunctionalRecord,
	PayloadRecord,
	PropertyRecord,
	RunEnvironment,
	SkewRecord,
	StallRecord,
	TimingRecord,
} from "../results/records";
import { summarizeSamples } from "./statistics.ts";
import type { TestReport } from "./test-report.ts";

const CLOCK_BOUND_MS = 2;

/** How an outcome reads: passed, failed, or neither. */
export type Tone = "pass" | "fail" | "caution";

/** An outcome word with an optional name, such as a verdict. */
export interface Status {
	label: string | null;
	word: string;
	tone: Tone;
}

/** A table cell: plain text, a code value, or a list of outcomes. */
export type Cell = string | { code: string } | { statuses: Status[] };

/** A run of text with inline code. */
export type Text = Array<string | { code: string }>;

/** A block of section content. */
export type Block =
	| { kind: "text"; text: Text }
	| { kind: "table"; headers: string[]; rows: Cell[][]; keyed: boolean }
	| { kind: "subsection"; title: string; blocks: Block[] };

/** A top-level section of the summary. */
export interface Section {
	id: string;
	title: string;
	blocks: Block[];
}

/** A problem with the run; a titled flag makes the run unciteable. */
export interface Flag {
	title: string | null;
	text: string;
}

/** A headline count of the run, such as tests passed out of all tests. */
export interface Readout {
	label: string;
	value: number;
	total: number;
	/** Names the rest, such as `failed` in "2 failed". */
	shortfall: string;
	/** How the rest reads when there is any. */
	shortfallTone: Tone;
}

/** Everything a summary shows, independent of its output format. */
export interface SummaryDocument {
	runId: string;
	flags: Flag[];
	readouts: Readout[];
	sections: Section[];
}

/** Formats a number for a table cell. */
function format(value: number): string {
	let formatted: string;

	if (Number.isNaN(value)) {
		formatted = "n/a";
	} else if (Number.isInteger(value)) {
		formatted = String(value);
	} else {
		formatted = value.toFixed(1);
	}

	return formatted;
}

/** Formats a nullable number for a table cell. */
function optional(value: number | null, fallback: string): string {
	let formatted = fallback;

	if (typeof value === "number") formatted = String(value);

	return formatted;
}

/** Describes a boolean outcome. */
function passStatus(passed: boolean, label: string | null = null): Status {
	let status: Status;

	if (passed) {
		status = { label, word: "pass", tone: "pass" };
	} else {
		status = { label, word: "fail", tone: "fail" };
	}

	return status;
}

/** Builds a text block. */
function text(...parts: Text): Block {
	return { kind: "text", text: parts };
}

/** Builds a table block. */
function table(headers: string[], rows: Cell[][], keyed = false): Block {
	return { kind: "table", headers, rows, keyed };
}

/** Groups items by key, keeping first-seen order. */
function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
	const groups = new Map<string, T[]>();

	for (const item of items) {
		const group = groups.get(key(item));

		if (group === undefined) {
			groups.set(key(item), [item]);
		} else {
			group.push(item);
		}
	}

	return groups;
}

/** Collects non-null values. */
function present(values: Array<number | null>): number[] {
	return values.filter((value): value is number => value !== null);
}

/** Identifies a timing series independent of board size. */
function seriesKey(record: TimingRecord): string {
	return `${record.scenario}/${record.series}/${record.direction}/${record.profile}`;
}

/** Tells whether a timing sample has a valid latency. */
function isMeasured(record: TimingRecord): boolean {
	return !record.missing && record.latencyMs !== null && record.invalid === undefined;
}

/** Lists the flags raised by the run itself and by its timing batches. */
function collectFlags(
	run: RunEnvironment,
	records: EvaluationRecord[],
	notes: string[],
	report: TestReport | null | undefined,
): Flag[] {
	const flags: Flag[] = [];

	if (run.endedAt === null) {
		flags.push({
			title: "Run did not finish:",
			text: "no end time in run.json, so the run crashed or was killed; results are partial",
		});
	}

	if (run.branch !== "main") flags.push({ title: "Not a reportable run:", text: "not on the main branch" });

	const dirtyTree = !run.clean;

	if (dirtyTree) flags.push({ title: "Not a reportable run:", text: "dirty working tree" });

	const worst = new Map<string, number>();

	for (const record of records) {
		if (record.kind === "timing" || record.kind === "stall") {
			let series: string;

			if (record.kind === "stall") {
				series = `${record.scenario}/${record.profile}/${record.stallMs} ms stall`;
			} else {
				series = seriesKey(record);
			}

			for (const [session, clock] of Object.entries(record.clock)) {
				const batch = `${series}/${record.boardSize} (session ${session})`;

				if (Math.abs(clock.driftMs) > CLOCK_BOUND_MS) {
					const key = `${batch}: clock drift`;

					worst.set(key, Math.max(worst.get(key) ?? 0, Math.abs(clock.driftMs)));
				}

				if (clock.errorMs > CLOCK_BOUND_MS) {
					const key = `${batch}: clock error`;

					worst.set(key, Math.max(worst.get(key) ?? 0, clock.errorMs));
				}
			}
		}
	}

	for (const record of records) {
		if (record.kind === "timing" && isString(record.invalid)) {
			flags.push({
				title: null,
				text: `Timing record ${seriesKey(record)}/${record.boardSize} trial ${record.trial} is invalid (${record.invalid}); counted as missing`,
			});
		}
	}

	const unmarked = records.filter(
		(record): record is TimingRecord => record.kind === "timing" && !record.missing && record.latencyMs === null,
	);

	for (const record of unmarked) {
		flags.push({
			title: null,
			text: `Timing record ${seriesKey(record)}/${record.boardSize} trial ${record.trial} has no latency but is not marked missing; counted as missing`,
		});
	}

	for (const [key, value] of worst) {
		flags.push({ title: null, text: `Timing batch ${key} ${format(value)} ms exceeds ${CLOCK_BOUND_MS} ms` });
	}

	if (report === null) {
		flags.push({
			title: null,
			text: "report.json is missing or unreadable: Playwright's test outcomes are not kept with this run",
		});
	}

	for (const note of notes) flags.push({ title: null, text: note });

	return flags;
}

/** Builds the environment table. */
function environment(run: RunEnvironment): Block[] {
	const packages = Object.entries(run.packages).map(([name, version]) => `${name}@${version}`);
	const profiles = run.profiles.map((profile) => profile.name);

	return [
		table(
			["Field", "Value"],
			[
				["Run", { code: run.runId }],
				["Started", { code: run.startedAt }],
				["Ended", run.endedAt ?? "not finished"],
				["Commit", { code: run.commit }],
				["Branch", run.branch ?? "none"],
				["Tag", run.tag ?? "none"],
				["Clean tree", String(run.clean)],
				["Command", { code: run.command }],
				["Packages", packages.join(", ")],
				["Sources", run.sources],
				["Lockfile SHA-256", { code: run.lockfileSha256 }],
				["Served builds SHA-256", run.buildsSha256 ?? "none served"],
				["Chromium", run.chromium],
				["Playwright", run.playwright],
				["Node", run.node],
				["OS", run.os],
				["CPU", run.cpu],
				["Profiles", profiles.join(", ")],
				["Seeds", run.seeds.join(", ")],
			],
			true,
		),
	];
}

/** Describes a functional outcome. */
function functionalStatus(outcome: FunctionalRecord["outcome"]): Status {
	let status: Status;

	if (outcome === "pass") {
		status = { label: null, word: outcome, tone: "pass" };
	} else {
		status = { label: null, word: outcome, tone: "fail" };
	}

	return status;
}

/** Builds functional results grouped by scenario. */
function functional(records: FunctionalRecord[]): Block[] {
	const blocks: Block[] = [];

	if (records.length === 0) {
		blocks.push(text("No functional records."));
	} else {
		for (const [scenario, group] of groupBy(records, (record) => record.scenario)) {
			const rows = group.map((record): Cell[] => [
				scenario,
				record.profile,
				{ statuses: [functionalStatus(record.outcome)] },
				String(record.trial),
				{ statuses: record.verdicts.map((verdict) => passStatus(verdict.pass, verdict.name)) },
				{ code: JSON.stringify(record.expected) },
				{ code: JSON.stringify(record.observed) },
				record.error ?? "",
			]);

			blocks.push({
				kind: "subsection",
				title: `Scenario ${scenario}`,
				blocks: [table(["Scenario", "Profile", "Outcome", "Trial", "Verdicts", "Expected", "Observed", "Error"], rows)],
			});
		}
	}

	return blocks;
}

/** Builds the timing row of one batch, described by its first record. */
function timingRow(first: TimingRecord, batch: TimingRecord[]): Cell[] {
	const measured = batch.filter(isMeasured);
	const latency = summarizeSamples(present(measured.map((record) => record.latencyMs)), batch.length - measured.length);
	const frame = summarizeSamples(present(measured.map((record) => record.frameLatencyMs)), 0);
	const late = present(batch.map((record) => record.lateArrivalMs));
	let lateArrivals = "0";

	if (late.length > 0) {
		const summary = summarizeSamples(late, 0);

		lateArrivals = `${late.length} (median ${format(summary.median)}, max ${format(summary.max)})`;
	}

	return [
		first.scenario,
		first.series,
		first.direction,
		first.profile,
		optional(first.boardSize, "n/a"),
		String(latency.n),
		String(latency.missing),
		format(latency.median),
		format(latency.p95),
		format(latency.p90),
		format(latency.min),
		format(latency.max),
		format(frame.median),
		lateArrivals,
	];
}

/** Builds timing tables per series, direction, profile and board size. */
function timings(records: TimingRecord[]): Block[] {
	let blocks: Block[];

	if (records.length === 0) {
		blocks = [text("No timing records.")];
	} else {
		const rows: Cell[][] = [];

		for (const [, series] of groupBy(records, seriesKey)) {
			for (const [, batch] of groupBy(series, (record) => String(record.boardSize))) {
				const first = batch[0];

				if (first) rows.push(timingRow(first, batch));
			}
		}

		blocks = [
			table(
				[
					"Scenario",
					"Series",
					"Direction",
					"Profile",
					"Board size",
					"n",
					"Missing",
					"Median ms",
					"p95 ms",
					"p90 ms",
					"Min ms",
					"Max ms",
					"Frame median ms",
					"Late arrivals ms",
				],
				rows,
			),
		];
	}

	return blocks;
}

/** Builds the stall row of one batch, described by its first record. */
function stallRow(first: StallRecord, batch: StallRecord[]): Cell[] {
	const arrived = batch.filter((record) => !record.missing);
	const missing = batch.length - arrived.length;
	const edit = summarizeSamples(present(arrived.map((record) => record.editToDisplayMs)), missing);
	const end = summarizeSamples(present(arrived.map((record) => record.stallEndToDisplayMs)), missing);
	const count = (kind: ConnectionKind) =>
		batch.reduce((total, record) => total + record.connections.filter((entry) => entry.kind === kind).length, 0);
	const offsets = summarizeSamples(
		batch.map((record) => record.editOffsetMs),
		0,
	);

	return [
		first.scenario,
		first.profile,
		String(first.stallMs),
		String(edit.n),
		String(missing),
		format(edit.median),
		format(edit.p95),
		format(end.median),
		format(end.p95),
		format(offsets.median),
		String(count("event-stream")),
		String(count("push")),
		String(count("other")),
		String(count("unknown")),
	];
}

/** Builds stalled-connection results per stall length. */
function stalls(records: StallRecord[]): Block[] {
	let blocks: Block[];

	if (records.length === 0) {
		blocks = [text("No stall records.")];
	} else {
		const rows: Cell[][] = [];

		for (const [, batch] of groupBy(records, (record) => `${record.scenario}/${record.profile}/${record.stallMs}`)) {
			const first = batch[0];

			if (first) rows.push(stallRow(first, batch));
		}

		blocks = [
			table(
				[
					"Scenario",
					"Profile",
					"Stall ms",
					"n",
					"Missing",
					"Edit to display median ms",
					"Edit to display p95 ms",
					"Stall end to display median ms",
					"Stall end to display p95 ms",
					"Edit offset median ms",
					"Reconnects (event streams)",
					"Pushes",
					"Other connections",
					"Unclassified",
				],
				rows,
			),
		];
	}

	return blocks;
}

/** Builds the payload row of one batch, described by its first record. */
function payloadRow(first: PayloadRecord, batch: PayloadRecord[]): Cell[] {
	const median = (pick: (record: PayloadRecord) => number): string =>
		format(summarizeSamples(batch.map(pick), 0).median);

	return [
		first.scenario,
		first.profile,
		optional(first.boardSize, "n/a"),
		first.direction,
		String(batch.length),
		median((record) => record.rawBytes),
		median((record) => record.wireBytes),
		median((record) => record.otherWireBytes),
		first.contentEncoding ?? "none",
		median((record) => record.gzipBytes),
		median((record) => record.brotliBytes),
	];
}

/** Builds payload sizes per board size, direction and profile. */
function payloads(records: PayloadRecord[]): Block[] {
	let blocks: Block[];

	if (records.length === 0) {
		blocks = [text("No payload records.")];
	} else {
		const rows: Cell[][] = [];
		const batches = groupBy(
			records,
			(record) => `${record.scenario}/${record.profile}/${record.boardSize}/${record.direction}`,
		);

		for (const [, batch] of batches) {
			const first = batch[0];

			if (first) rows.push(payloadRow(first, batch));
		}

		blocks = [
			table(
				[
					"Scenario",
					"Profile",
					"Board size",
					"Direction",
					"n",
					"Raw bytes",
					"Wire bytes",
					"Other wire bytes",
					"Encoding",
					"Gzip bytes",
					"Brotli bytes",
				],
				rows,
			),
		];
	}

	return blocks;
}

/** Builds the clock-skew trials. */
function skew(records: SkewRecord[]): Block[] {
	let blocks: Block[];

	if (records.length === 0) {
		blocks = [text("No skew records.")];
	} else {
		blocks = [
			table(
				["Scenario", "Profile", "Trial", "Skew ms", "Expected winner", "Observed winner", "Lost window ms", "Cap ms"],
				records.map((record) => [
					record.scenario,
					record.profile,
					String(record.trial),
					String(record.skewMs),
					record.expectedWinner,
					record.observedWinner,
					String(record.lostWindowMs),
					optional(record.capMs, "none"),
				]),
			),
		];
	}

	return blocks;
}

/** Builds property test results and the counterexamples of failed ones. */
function properties(records: PropertyRecord[]): Block[] {
	let blocks: Block[];

	if (records.length === 0) {
		blocks = [text("No property records.")];
	} else {
		blocks = [
			table(
				["Property", "Runs", "Max operations", "Replicas", "Applicable", "Result"],
				records.map((record) => {
					let replicas = String(record.replicas);

					if (record.minReplicas < record.replicas) replicas = `${record.minReplicas}–${record.replicas}`;

					return [
						record.property,
						String(record.runs),
						String(record.maxOperations),
						replicas,
						`applicable in ${record.applicableRuns} of ${record.runs} runs`,
						{ statuses: [passStatus(record.passed)] },
					];
				}),
			),
		];

		for (const record of records.filter((candidate) => !candidate.passed)) {
			blocks.push(text(`Counterexample for ${record.property}: `, { code: record.counterexample ?? "none recorded" }));
		}
	}

	return blocks;
}

/** Describes a test that did not pass. */
function testStatus(status: TestReport["notPassed"][number]["status"]): Status {
	let described: Status;

	if (status === "failed") {
		described = { label: null, word: status, tone: "fail" };
	} else {
		described = { label: null, word: status, tone: "caution" };
	}

	return described;
}

/** Builds the tests of Playwright's report that failed, were skipped or were flaky. */
function testOutcomes(report: TestReport): Block[] {
	const counts = text(
		`${report.passed} of ${report.total} tests passed; ${report.notPassed.length} failed, were skipped or flaky.`,
	);
	const blocks = [counts];

	if (report.notPassed.length > 0) {
		const rows = report.notPassed.map((test): Cell[] => [
			{ statuses: [testStatus(test.status)] },
			test.title,
			test.error ?? "",
		]);

		blocks.push(table(["Status", "Test", "Error"], rows));
	}

	return blocks;
}

/** Counts the headline outcomes of a run. */
function collectReadouts(
	report: TestReport | null | undefined,
	functionalRecords: FunctionalRecord[],
	timingRecords: TimingRecord[],
	propertyRecords: PropertyRecord[],
): Readout[] {
	const readouts: Readout[] = [];

	if (report) {
		readouts.push({
			label: "Tests passed",
			value: report.passed,
			total: report.total,
			shortfall: "not passed",
			shortfallTone: "fail",
		});
	}

	if (functionalRecords.length > 0) {
		readouts.push({
			label: "Functional cases passed",
			value: functionalRecords.filter((record) => record.outcome === "pass").length,
			total: functionalRecords.length,
			shortfall: "failed",
			shortfallTone: "fail",
		});
	}

	if (timingRecords.length > 0) {
		readouts.push({
			label: "Timing samples measured",
			value: timingRecords.filter(isMeasured).length,
			total: timingRecords.length,
			shortfall: "missing",
			shortfallTone: "caution",
		});
	}

	if (propertyRecords.length > 0) {
		readouts.push({
			label: "Properties passed",
			value: propertyRecords.filter((record) => record.passed).length,
			total: propertyRecords.length,
			shortfall: "failed",
			shortfallTone: "fail",
		});
	}

	return readouts;
}

/** Builds the summary of a run; `report` is undefined for a run without a Playwright report and null when it is missing. */
export function buildSummary(
	run: RunEnvironment,
	records: EvaluationRecord[],
	notes: string[] = [],
	report?: TestReport | null,
): SummaryDocument {
	const functionalRecords = records.filter((record): record is FunctionalRecord => record.kind === "functional");
	const timingRecords = records.filter((record): record is TimingRecord => record.kind === "timing");
	const stallRecords = records.filter((record): record is StallRecord => record.kind === "stall");
	const payloadRecords = records.filter((record): record is PayloadRecord => record.kind === "payload");
	const skewRecords = records.filter((record): record is SkewRecord => record.kind === "skew");
	const propertyRecords = records.filter((record): record is PropertyRecord => record.kind === "property");
	const sections: Section[] = [{ id: "environment", title: "Environment", blocks: environment(run) }];

	if (report) {
		sections.push({ id: "test-outcomes", title: "Test outcomes", blocks: testOutcomes(report) });
	}

	sections.push(
		{ id: "functional", title: "Functional results", blocks: functional(functionalRecords) },
		{ id: "timings", title: "Timings", blocks: timings(timingRecords) },
		{ id: "stalls", title: "Stalls", blocks: stalls(stallRecords) },
		{ id: "payloads", title: "Payload sizes", blocks: payloads(payloadRecords) },
		{ id: "skew", title: "Clock skew", blocks: skew(skewRecords) },
		{ id: "properties", title: "Property tests", blocks: properties(propertyRecords) },
	);

	return {
		runId: run.runId,
		flags: collectFlags(run, records, notes, report),
		readouts: collectReadouts(report, functionalRecords, timingRecords, propertyRecords),
		sections,
	};
}
