import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import type { PayloadRecord } from "./records";
import { createResultsWriter } from "./results-writer";

const record = (trial: number): PayloadRecord => ({
	kind: "payload",
	scenario: "payload-size",
	profile: "unshaped",
	boardSize: 10,
	trial,
	seed: null,
	at: "2026-12-16T10:00:00.000Z",
	direction: "up",
	rawBytes: 100,
	wireBytes: 50,
	otherWireBytes: 0,
	contentEncoding: "gzip",
	gzipBytes: 50,
	brotliBytes: 40,
});

describe("createResultsWriter", () => {
	it("writes each record as one line immediately", () => {
		const directory = mkdtempSync(join(tmpdir(), "results-writer-"));
		const writer = createResultsWriter(directory);

		writer.write(record(1));
		const written = readFileSync(join(directory, "records.jsonl"), "utf8").trim().split("\n");

		expect(written).toHaveLength(1);
		expect(JSON.parse(written[0] ?? "")).toStrictEqual(record(1));
	});

	it("appends without rewriting", () => {
		const directory = mkdtempSync(join(tmpdir(), "results-writer-"));
		const writer = createResultsWriter(join(directory, "nested", "run"));

		writer.write(record(1));
		writer.write(record(2));
		const written = readFileSync(join(directory, "nested", "run", "records.jsonl"), "utf8")
			.trim()
			.split("\n")
			.map((line): unknown => JSON.parse(line));

		expect(written).toStrictEqual([record(1), record(2)]);
	});
});
