import { createHash } from "node:crypto";
import { basename } from "node:path";
import { isDeepStrictEqual } from "node:util";

import { isArray } from "@goodstate/guards/is-array";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";
import { Time } from "@goodstate/time";
import {
	array,
	assert,
	asyncProperty,
	defaultReporter,
	integer,
	record,
	type RunDetails,
	type UniversalPlugin,
} from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { collectEnvironment } from "../harness/results/environment.ts";
import type { RunEnvironment } from "../harness/results/records.ts";
import { createResultsWriter } from "../harness/results/results-writer.ts";
import { describeCommand, git, repositoryRoot, reserveRunFolder } from "../harness/results/run-folder.ts";
import { finishRun, startRun } from "../harness/results/run.ts";
import {
	happenedBefore,
	maxOperations,
	offsetArbitrary,
	planArbitrary,
	simulate,
	type StepState,
	type Trace,
} from "./network.ts";
import { type Field, fields } from "./operations.ts";
import { createReplica, type Register, type Replica, readRegisters } from "./replica.ts";

const ticketIds = ["t0", "t1", "t2", "t3", "t4", "t5"];
const seeded = ["t0", "t1"];
const minReplicas = 3;
const maxReplicas = 5;
const defaultRuns = 10_000;
const timeoutMs = 24 * 60 * 60 * 1000;

const scenarioArbitrary = integer({ min: minReplicas, max: maxReplicas }).chain((count) =>
	record({
		offsets: array(offsetArbitrary, { minLength: count, maxLength: count }),
		plan: planArbitrary(count, ticketIds),
	}),
);

/** Returns `value` with object keys sorted at every level, so equal states serialize equally. */
function canonical(value: unknown): unknown {
	let result = value;

	if (isArray(value)) {
		result = value.map(canonical);
	} else if (isPlainObject(value)) {
		result = Object.fromEntries(
			Object.keys(value)
				.toSorted()
				.map((key) => [key, canonical(value[key])]),
		);
	}

	return result;
}

function deletedTickets(trace: Trace): Set<string> {
	return new Set(
		trace.events.filter((event) => event.operation.kind === "delete").map((event) => event.operation.ticket),
	);
}

/** Reads `EVALUATION_CONVERGENCE_RUNS`, or the default, as a positive integer. */
function configuredRuns(): number {
	const runs = Number(process.env.EVALUATION_CONVERGENCE_RUNS || String(defaultRuns));
	let result: number;

	if (Number.isInteger(runs) && runs >= 1) {
		result = runs;
	} else {
		throw new Error(
			`EVALUATION_CONVERGENCE_RUNS must be a positive integer, got ${process.env.EVALUATION_CONVERGENCE_RUNS}`,
		);
	}

	return result;
}

/** Parses `EVALUATION_SEED` as an unsigned 32-bit integer. */
function parseSeed(configuredSeed: string): number {
	const parsed = Number(configuredSeed);
	let result: number;

	if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 0xffffffff) {
		result = parsed;
	} else {
		throw new Error(`EVALUATION_SEED must be an unsigned 32-bit integer, got ${configuredSeed}`);
	}

	return result;
}

/** Tells whether any replica shows `ticket`, throwing when one shows its `field` with a value other than `value`. */
function lastEditShown(replicas: Replica[], ticket: string, field: Field, value: string): boolean {
	const views = replicas.map((replica, index) => ({
		index,
		shown: replica.tickets().find((entry) => entry.id === ticket),
	}));
	const wrong = views.find(({ shown }) => shown !== undefined && shown[field] !== value);

	if (wrong?.shown) {
		throw new Error(
			`Replica ${wrong.index} shows ${field} ${JSON.stringify(wrong.shown[field])} on ${ticket}, but the last edit was ${JSON.stringify(value)}`,
		);
	}

	return views.some(({ shown }) => shown !== undefined);
}

interface PropertyDefinition {
	name: string;
	/** Throws when the state after a step already breaks the property. */
	inspect?: (state: StepState) => void;
	/** Throws when the run broke the property, and tells whether the run exercised it. */
	check(trace: Trace, replicas: Replica[]): boolean;
}

const properties: PropertyDefinition[] = [
	{
		name: "replicas converge",
		check(_trace, replicas) {
			const [first, ...others] = replicas;
			let converged = false;

			if (first) {
				const snapshot = first.snapshot();
				const encoded = canonical(first.encoded());

				for (const [index, replica] of others.entries()) {
					let difference: string | undefined = `Replica ${index + 1} state differs from the server's after the flood`;

					if (isDeepStrictEqual(replica.snapshot(), snapshot)) {
						difference = `Replica ${index + 1} encoded state differs from the server's after the flood`;

						if (isDeepStrictEqual(canonical(replica.encoded()), encoded)) difference = undefined;
					}

					if (difference) throw new Error(difference);
				}

				converged = true;
			}

			return converged;
		},
	},
	{
		name: "concurrent edits to different fields survive",
		check(trace, replicas) {
			const writers = trace.events.filter((event) => Object.keys(event.fields).length > 0);
			const edits = writers.filter((event) => event.operation.kind !== "create");
			let checked = false;

			for (const event of edits) {
				const { ticket } = event.operation;

				for (const field of fields) {
					const value = event.fields[field];

					if (isString(value)) {
						const lastEdit = writers.every(
							(other) =>
								other === event ||
								!(other.operation.ticket === ticket && other.fields[field] !== undefined) ||
								happenedBefore(other, event),
						);
						const concurrentOtherField = writers.some(
							(other) =>
								other.operation.ticket === ticket &&
								fields.some((otherField) => otherField !== field && other.fields[otherField] !== undefined) &&
								other !== event &&
								!happenedBefore(other, event) &&
								!happenedBefore(event, other),
						);

						if (lastEdit && concurrentOtherField && lastEditShown(replicas, ticket, field, value)) checked = true;
					}
				}
			}

			return checked;
		},
	},
	{
		name: "greatest timestamp wins on the same field",
		check(trace, replicas) {
			const finals = replicas.map((replica) => readRegisters(replica.encoded()));
			const ticketsBefore = new Set([
				...trace.preFlood.flatMap((registers) => [...registers.keys()]),
				...trace.events.map((event) => event.operation.ticket),
			]);
			let concurrentWrites = false;

			for (const ticket of ticketsBefore) {
				for (const field of fields) {
					const merged = trace.preFlood.flatMap((registers) => registers.get(ticket)?.[field] ?? []);
					const written = trace.events.filter(
						(event) => event.operation.ticket === ticket && event.fields[field] !== undefined,
					);
					let winner: Register | undefined;

					for (const register of [...merged, ...written.flatMap((event) => event.registers[field] ?? [])]) {
						if (
							winner === undefined ||
							Time.fromTimestamp(register.timestamp).compare(Time.fromTimestamp(winner.timestamp)) > 0
						) {
							winner = register;
						}
					}

					if (winner) {
						const held = finals.map((registers, index) => ({ index, register: registers.get(ticket)?.[field] }));
						const wrong = held.find(
							({ register }) =>
								register !== undefined &&
								(register.timestamp !== winner.timestamp || !isDeepStrictEqual(register.data, winner.data)),
						);

						if (wrong?.register) {
							throw new Error(
								`Replica ${wrong.index} holds ${field} ${JSON.stringify(wrong.register.data)} at ${wrong.register.timestamp} on ${ticket}, but the greatest timestamp was ${winner.timestamp} with ${JSON.stringify(winner.data)}`,
							);
						}

						const live = finals.some((registers) => registers.get(ticket) !== undefined);

						if (
							live &&
							written.some((left) =>
								written.some((right) => left !== right && !happenedBefore(left, right) && !happenedBefore(right, left)),
							)
						) {
							concurrentWrites = true;
						}
					}
				}
			}

			return concurrentWrites;
		},
	},
	{
		name: "deleted tickets stay deleted",
		inspect({ replicas, clocks, events }) {
			for (const [index, replica] of replicas.entries()) {
				const clock = clocks[index] ?? [];
				const shown = new Set(replica.tickets().map((ticket) => ticket.id));

				for (const event of events) {
					const seen = (clock[event.replica] ?? 0) >= (event.clock[event.replica] ?? 0);

					if (event.operation.kind === "delete" && seen && shown.has(event.operation.ticket)) {
						throw new Error(`Replica ${index} shows ${event.operation.ticket} after seeing its deletion`);
					}
				}
			}
		},
		check(trace, replicas) {
			const deleted = deletedTickets(trace);

			for (const [index, replica] of replicas.entries()) {
				for (const ticket of replica.tickets()) {
					if (deleted.has(ticket.id)) throw new Error(`Replica ${index} shows deleted ${ticket.id} after the flood`);
				}
			}

			return deleted.size > 0;
		},
	},
	{
		name: "each ticket appears once in order",
		inspect({ replicas }) {
			for (const [index, replica] of replicas.entries()) {
				const ids = replica.tickets().map((ticket) => ticket.id);

				if (new Set(ids).size < ids.length) {
					throw new Error(`Replica ${index} shows a ticket twice: ${ids.join(",")}`);
				}
			}
		},
		check(trace, replicas) {
			const deleted = deletedTickets(trace);
			const expected = [...trace.created].filter((ticket) => !deleted.has(ticket)).toSorted();

			const views = replicas.map((replica, index) => ({
				index,
				shown: replica
					.tickets()
					.map((ticket) => ticket.id)
					.toSorted(),
			}));
			const wrong = views.find(({ shown }) => !isDeepStrictEqual(shown, expected));

			if (wrong) {
				throw new Error(
					`Replica ${wrong.index} shows ${wrong.shown.join(",")}, expected each of ${expected.join(",")} once`,
				);
			}

			return true;
		},
	},
];

/** Failure details captured from a fast-check run. */
interface RunOutcome {
	failed: boolean;
	errorInstance: unknown;
	counterexample: unknown;
	counterexamplePath: string | null;
	numShrinks: number;
}

describe("scenario 16: convergence", () => {
	let directory = "";
	let seed = 0;
	let writer: ReturnType<typeof createResultsWriter> | undefined;
	let clocksSeparate = false;
	const runs = configuredRuns();

	beforeAll(() => {
		const reserved = reserveRunFolder();
		const environment = collectEnvironment({
			git,
			repositoryRoot,
			buildsRoot: null,
			command: describeCommand(["vitest", "run", "--project", "convergence", ...process.argv.slice(2)]),
			chromium: "not used",
			playwright: "not used",
		});

		directory = reserved.directory;
		seed = createHash("sha256").update(basename(directory)).digest().readUInt32BE(0);

		const configuredSeed = process.env.EVALUATION_SEED;

		if (configuredSeed) seed = parseSeed(configuredSeed);

		const run: RunEnvironment = {
			...environment,
			runId: basename(directory),
			startedAt: reserved.startedAt,
			seeds: [seed],
		};

		startRun(directory, run);
		writer = createResultsWriter(directory);
	});

	afterAll(() => {
		if (directory.length > 0) finishRun(directory);
	});

	it("separate module instances have separate clocks", async () => {
		const first = await createReplica({ offsetMs: 0, server: true });
		const second = await createReplica({ offsetMs: 0, server: false });
		const ahead = await createReplica({ offsetMs: 3_600_000, server: false });

		expect(first.id).not.toBe(second.id);
		expect(first.id).not.toBe(ahead.id);

		ahead.createBoard(["t0"]);
		first.receive(ahead.exchange());
		second.createBoard(["t0"]);

		const aheadStamp = readRegisters(ahead.encoded()).get("t0")?.title?.timestamp;
		const secondStamp = readRegisters(second.encoded()).get("t0")?.title?.timestamp;

		expect(aheadStamp?.split("+").at(-1)).toBe(ahead.id);
		expect(secondStamp?.split("+").at(-1)).toBe(second.id);
		expect(Time.fromTimestamp(secondStamp ?? "").getTime()).toBeLessThan(
			Time.fromTimestamp(aheadStamp ?? "").getTime() - 3_000_000,
		);

		clocksSeparate = true;
	});

	it.each(properties)(
		"property $name",
		async (property) => {
			expect(clocksSeparate, "the guard test passed").toBe(true);

			if (writer === undefined) {
				throw new Error("beforeAll did not create the results writer, so no property record can be written");
			}

			const results = writer;

			const counter = { applicableRuns: 0 };
			const run: { outcome: RunOutcome | null } = { outcome: null };
			const capture: UniversalPlugin = <Ts>() => ({
				onAllRunsComplete(details: RunDetails<Ts>) {
					run.outcome = {
						failed: details.failed,
						errorInstance: details.errorInstance,
						counterexample: details.counterexample,
						counterexamplePath: details.counterexamplePath,
						numShrinks: details.numShrinks,
					};
				},
			});
			let report: string | null = null;

			try {
				await assert(
					asyncProperty(scenarioArbitrary, async ({ offsets, plan }) => {
						const replicas: Replica[] = [];

						for (const [index, offsetMs] of offsets.entries()) {
							replicas.push(await createReplica({ offsetMs, server: index === 0 }));
						}

						const trace = simulate(replicas, plan, seeded, property.inspect);

						if (property.check(trace, replicas)) counter.applicableRuns++;
					}),
					{ numRuns: runs, seed, noDefaultPlugins: true, plugins: [capture, defaultReporter()] },
				);
			} catch (error) {
				report = error instanceof Error ? error.message : "The property failed";
			}

			const result = run.outcome;
			let counterexample: string | null = null;

			if (result?.failed) {
				report ??= "The property failed";
				let error = String(result.errorInstance);

				if (result.errorInstance instanceof Error) error = result.errorInstance.message;

				counterexample = JSON.stringify({
					input: Array.isArray(result.counterexample) ? (result.counterexample[0] ?? null) : null,
					error,
					path: result.counterexamplePath,
					shrinks: result.numShrinks,
				});
			}

			results.write({
				kind: "property",
				scenario: "16",
				profile: "in-memory",
				boardSize: null,
				trial: 0,
				seed,
				at: new Date().toISOString(),
				property: property.name,
				runs,
				maxOperations,
				replicas: maxReplicas,
				minReplicas,
				passed: result?.failed === false,
				counterexample,
				applicableRuns: counter.applicableRuns,
			});

			expect(report).toBeNull();
		},
		timeoutMs,
	);
});
