import { isString } from "@goodstate/guards/is-string";
import { type Arbitrary, array, boolean, constant, integer, nat, oneof, record, subarray, tuple } from "fast-check";

import { type Field, fields, type Operation, operationArbitrary, writtenFields } from "./operations.ts";
import { readRegisters, type Register, type Replica } from "./replica.ts";

/** Index of the server-style replica; every other replica exchanges only with it. */
const serverIndex = 0;

/** Most operations in one run. */
export const maxOperations = 50;

/** Most heal-and-flood rounds before the flood counts as not settling. */
const maxFloodRounds = 10;

/**
 * One step of a run, with replicas and in-flight messages given by index: a `duplicate` delivery keeps its message in
 * flight, and a `partition` cuts the listed clients off until the next partition or heal.
 */
type Step =
	| { apply: [number, Operation] }
	| { send: [number, number] }
	| { deliver: number; duplicate: boolean }
	| { partition: number[] }
	| { heal: true };

/** The steps of one run, before the final heal and flood. */
export type DeliveryPlan = Step[];

/** An operation that took effect on one replica of a run. */
export interface OperationEvent {
	replica: number;
	/** Vector clock of `replica` right after the operation, one counter per replica index. */
	clock: number[];
	operation: Operation;
	/** Values the operation wrote to the fields it restamped. */
	fields: Partial<Record<Field, string>>;
	/** Registers of the restamped fields right after the operation. */
	registers: Partial<Record<Field, Register>>;
}

/** What a run did, for the properties to check. */
export interface Trace {
	events: OperationEvent[];
	/** Ids of the seeded tickets and of every ticket a create operation added. */
	created: Set<string>;
	/** Each replica's registers by ticket id, just before the final heal and flood. */
	preFlood: Array<Map<string, Partial<Record<Field, Register>>>>;
	floodRounds: number;
}

/** State visible to an inspector after each step. */
export interface StepState {
	replicas: Replica[];
	/** Each replica's vector clock, by replica index. */
	clocks: number[][];
	events: OperationEvent[];
}

interface Message {
	from: number;
	to: number;
	payload: string;
	clock: number[];
}

/** Tells whether `earlier` happened before `later`: `later`'s replica had seen `earlier` when it ran. */
export function happenedBefore(earlier: OperationEvent, later: OperationEvent): boolean {
	return earlier !== later && (later.clock[earlier.replica] ?? 0) >= (earlier.clock[earlier.replica] ?? 0);
}

/** Returns what `operation` wrote on `replica`: values and registers of the fields restamped since `before`. */
function restamped(
	operation: Operation,
	before: Partial<Record<Field, Register>> | undefined,
	replica: Replica,
): Pick<OperationEvent, "fields" | "registers"> {
	const intended = writtenFields(operation);
	const after = readRegisters(replica.encoded()).get(operation.ticket);
	const written: Pick<OperationEvent, "fields" | "registers"> = { fields: {}, registers: {} };

	const changed = fields.filter((field) => after?.[field]?.timestamp !== before?.[field]?.timestamp);

	for (const field of changed) {
		const value = intended[field];
		const register = after?.[field];

		if (isString(value) && register) {
			if (register.data === value) {
				written.fields[field] = value;
				written.registers[field] = register;
			} else {
				throw new Error(
					`${operation.kind} wrote ${JSON.stringify(register.data)} to ${field}, not ${JSON.stringify(value)}`,
				);
			}
		}
	}

	return written;
}

/** Generates delivery plans for `replicas` replicas with up to {@link maxOperations} operations on `ticketIds`. */
export function planArbitrary(replicas: number, ticketIds: string[]): Arbitrary<DeliveryPlan> {
	const client = integer({ min: 1, max: replicas - 1 });
	const clients = Array.from({ length: replicas - 1 }, (_, index) => index + 1);
	const send: Arbitrary<Step> = record({ client, toServer: boolean() }).map(({ client: index, toServer }) => {
		let step: Step;

		if (toServer) {
			step = { send: [index, serverIndex] };
		} else {
			step = { send: [serverIndex, index] };
		}

		return step;
	});
	const deliver: Arbitrary<Step> = record({ deliver: nat({ max: 15 }), duplicate: boolean() });
	const partition: Arbitrary<Step> = record({ partition: subarray(clients, { minLength: 1 }) });
	const heal = constant<Step>({ heal: true });
	const networkStep = oneof(
		{ arbitrary: send, weight: 4 },
		{ arbitrary: deliver, weight: 4 },
		{ arbitrary: partition, weight: 1 },
		{ arbitrary: heal, weight: 1 },
	);
	const slot = record({
		apply: tuple(client, operationArbitrary(ticketIds)),
		afterwards: array(networkStep, { maxLength: 4 }),
	});

	return array(slot, { maxLength: maxOperations, size: "max" }).map((slots) => {
		const plan: DeliveryPlan = [];

		for (const { apply, afterwards } of slots) plan.push({ apply }, ...afterwards);

		return plan;
	});
}

/** Replica clock offsets in ms within ±1 hour, with zero as its own frequent case. */
export const offsetArbitrary = oneof(constant(0), integer({ min: -3_600_000, max: 3_600_000 }));

/** Runs `plan` from the server's board, then heals, delivers what is in flight and floods until no replica changes. */
export function simulate(
	replicas: Replica[],
	plan: DeliveryPlan,
	seeded: readonly string[],
	inspect?: (state: StepState) => void,
): Trace {
	const server = replicas.find((replica, index) => index === serverIndex && replica.server);

	if (server === undefined) throw new Error("The first replica must be the server");

	const clocks = replicas.map(() => replicas.map(() => 0));
	const events: OperationEvent[] = [];
	const created = new Set(seeded);
	const inFlight: Message[] = [];
	const cut = new Set<number>();

	server.createBoard(seeded);

	const clients = replicas.filter((replica) => replica !== server);

	for (const replica of clients) replica.receive(server.exchange());

	const deliver = (message: Message) => {
		const target = replicas[message.to];
		const clock = clocks[message.to];

		if (target === undefined || clock === undefined) throw new Error(`No replica ${message.to}`);

		target.receive(message.payload);

		for (let index = 0; index < clock.length; index++) {
			clock[index] = Math.max(clock[index] ?? 0, message.clock[index] ?? 0);
		}
	};

	const send = (from: number, to: number): Message => {
		const source = replicas[from];
		const clock = clocks[from];

		if (source === undefined || clock === undefined) throw new Error(`No replica ${from}`);

		return { from, to, payload: source.exchange(), clock: [...clock] };
	};

	for (const step of plan) {
		if ("apply" in step) {
			const [index, operation] = step.apply;
			const replica = replicas[index];
			const clock = clocks[index];

			if (replica === undefined || clock === undefined) throw new Error(`No replica ${index}`);

			const fresh = operation.kind !== "create" || !created.has(operation.ticket);
			const before = readRegisters(replica.encoded()).get(operation.ticket);

			if (fresh && replica.apply(operation)) {
				if (operation.kind === "create") created.add(operation.ticket);

				clock[index] = (clock[index] ?? 0) + 1;
				events.push({ replica: index, clock: [...clock], operation, ...restamped(operation, before, replica) });
			}
		} else if ("send" in step) {
			const [from, to] = step.send;
			const cutEnds = [from, to].filter((index) => cut.has(index));

			if (cutEnds.length === 0) inFlight.push(send(from, to));
		} else if ("deliver" in step) {
			if (inFlight.length > 0) {
				const index = step.deliver % inFlight.length;
				const message = inFlight[index];

				if (message) {
					if (cut.has(message.from) || cut.has(message.to)) {
						inFlight.splice(index, 1);
					} else if (step.duplicate) {
						deliver(message);
					} else {
						deliver(message);
						inFlight.splice(index, 1);
					}
				}
			}
		} else if ("partition" in step) {
			cut.clear();

			for (const index of step.partition) cut.add(index);
		} else {
			cut.clear();
		}

		inspect?.({ replicas, clocks, events });
	}

	const preFlood = replicas.map((replica) => readRegisters(replica.encoded()));

	for (const message of inFlight) deliver(message);

	inspect?.({ replicas, clocks, events });

	const clientIndexes = replicas.map((_, index) => index).filter((index) => index !== serverIndex);
	let round = 0;
	let changing = true;

	while (changing && round < maxFloodRounds) {
		round++;

		const before = replicas.map((replica) => replica.exchange());

		for (const index of clientIndexes) deliver(send(index, serverIndex));

		for (const index of clientIndexes) deliver(send(serverIndex, index));

		inspect?.({ replicas, clocks, events });

		changing = replicas.some((replica, index) => replica.exchange() !== before[index]);
	}

	if (changing) throw new Error(`The heal-and-flood phase did not settle within ${maxFloodRounds} rounds`);

	return { events, created, preFlood, floodRounds: round };
}
