import type { NetworkProfile } from "../network/profiles";
import type { ConnectionKind } from "../network/shaping-proxy";

/** A device or the server taking part in a scenario. */
export type Session = "A" | "B" | "A2" | "C" | "server";

/** Fields shared by every record. */
interface RecordHeader {
	scenario: string;
	profile: string;
	/** Tickets on the seeded board, or `null` for a scenario without one. */
	boardSize: number | null;
	trial: number;
	/** Seed of the scenario's random choices, or `null` for a scenario that makes none. */
	seed: number | null;
	/** ISO 8601 time the record was written. */
	at: string;
}

/** Expected and observed state of a functional scenario. */
export interface FunctionalRecord extends RecordHeader {
	kind: "functional";
	expected: Partial<Record<Session, unknown>>;
	observed: Partial<Record<Session, unknown>>;
	verdicts: Array<{ name: string; pass: boolean }>;
	outcome: "pass" | "fail" | "error";
	/** Message of the exception behind an `error` outcome, or `null` for any other. */
	error: string | null;
	/** Path of the trace Playwright keeps for a failed run, or `null` without one. */
	trace: string | null;
}

/** One propagation or load timing sample. */
export interface TimingRecord extends RecordHeader {
	kind: "timing";
	series: "remote" | "local" | "load-warm" | "load-cold" | "load-online";
	direction: "A->B" | "B->A" | "A" | "B";
	/** Start mark on the Node runner's `performance.now()` clock, like every other mark. */
	startMs: number;
	endMs: number | null;
	/** Next animation frame after the end mark, or `null` when it wasn't recorded. */
	frameEndMs: number | null;
	latencyMs: number | null;
	frameLatencyMs: number | null;
	missing: boolean;
	/** Latency of an end mark past the missing timeout when the update landed within the trial's bound, else `null`. */
	lateArrivalMs: number | null;
	/** Why the sample is invalid and counted as missing, or absent for a valid one. */
	invalid?: string;
	/** Offset that converted each page's marks, with its error bound and drift. */
	clock: Partial<Record<Session, { offsetMs: number; errorMs: number; driftMs: number }>>;
}

/** One stalled-connection trial. */
export interface StallRecord extends RecordHeader {
	kind: "stall";
	stallMs: number;
	editToDisplayMs: number | null;
	stallEndToDisplayMs: number | null;
	/** Stall start on the Node runner's `performance.now()` clock. */
	stallStartMs: number;
	stallEndMs: number;
	/** Time from the stall's start to the edit's start mark. */
	editOffsetMs: number;
	/**
	 * Every connection either proxy accepted from the stall's start until the update landed, with `atMs` counted from
	 * that start and `event-stream` marking a reconnect.
	 */
	connections: Array<{ session: Session; atMs: number; kind: ConnectionKind }>;
	missing: boolean;
	/** Offset that converted each page's marks, with its error bound and drift. */
	clock: Partial<Record<Session, { offsetMs: number; errorMs: number; driftMs: number }>>;
}

/** Sizes of one sync payload. */
export interface PayloadRecord extends RecordHeader {
	kind: "payload";
	/** Measured payload: `up` for A's push, `down` for the `entries` event B receives and `echo` for B's push back. */
	direction: "up" | "down" | "echo";
	/** Size of the decoded payload. */
	rawBytes: number;
	/** Wire bytes of the payload's request, head included, or of the chunks that carried its event. */
	wireBytes: number;
	/** Wire bytes of everything else the same proxy carried in that direction while the edit was measured. */
	otherWireBytes: number;
	/** The payload's `Content-Encoding`, or `null` for none. */
	contentEncoding: string | null;
	gzipBytes: number;
	brotliBytes: number;
}

/** Outcome of a clock-skew trial. */
export interface SkewRecord extends RecordHeader {
	kind: "skew";
	/** Skew of A's clock, negative when it runs slow. */
	skewMs: number;
	expectedWinner: Session;
	observedWinner: Session | "neither";
	/** Time from the edit a user expects to win until both devices show it, or `over-cap` past `capMs`. */
	lostWindowMs: number | "over-cap";
	/** Cap of `lostWindowMs`, or `null` for none. */
	capMs: number | null;
}

/** Result of a convergence property test. */
export interface PropertyRecord extends RecordHeader {
	kind: "property";
	property: string;
	runs: number;
	maxOperations: number;
	/** Most replicas in a run. */
	replicas: number;
	minReplicas: number;
	passed: boolean;
	/** JSON of a failure's shrunk counterexample, error and replay path, or `null` when none was recorded. */
	counterexample: string | null;
	/** Runs that had a case for the property to check. */
	applicableRuns: number;
}

/** Any record written to `records.jsonl`. */
export type EvaluationRecord =
	| FunctionalRecord
	| TimingRecord
	| StallRecord
	| PayloadRecord
	| SkewRecord
	| PropertyRecord;

/** Everything needed to identify and reproduce a run, stored in `run.json`. */
export interface RunEnvironment {
	runId: string;
	startedAt: string;
	/** ISO 8601 end time, or `null` for a run that didn't finish. */
	endedAt: string | null;
	commit: string;
	clean: boolean;
	/** Checked-out branch, `null` on a detached HEAD and missing from runs recorded before it was. */
	branch?: string | null;
	tag: string | null;
	packages: Record<string, string>;
	sources: "workspace";
	lockfileSha256: string;
	/** SHA-256 of the served builds, or `null` for a run that serves none. */
	buildsSha256: string | null;
	command: string;
	chromium: string;
	playwright: string;
	node: string;
	os: string;
	cpu: string;
	profiles: NetworkProfile[];
	seeds: number[];
}
