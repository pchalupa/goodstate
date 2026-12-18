import type { NetworkProfile } from "../network/profiles";
import type { ConnectionKind } from "../network/shaping-proxy";

/** A device or the server taking part in a scenario. */
export type Session = "A" | "B" | "A2" | "C" | "server";

/** Fields shared by every record. */
interface RecordHeader {
	scenario: string;
	profile: string;
	boardSize: number | null;
	trial: number;
	seed: number | null;
	at: string;
}

/** Expected and observed state of a functional scenario. */
export interface FunctionalRecord extends RecordHeader {
	kind: "functional";
	expected: Partial<Record<Session, unknown>>;
	observed: Partial<Record<Session, unknown>>;
	verdicts: Array<{ name: string; pass: boolean }>;
	outcome: "pass" | "fail" | "error";
	error: string | null;
	trace: string | null;
}

/** One propagation or load timing sample. */
export interface TimingRecord extends RecordHeader {
	kind: "timing";
	series: "remote" | "local" | "load-warm" | "load-cold" | "load-online";
	direction: "A->B" | "B->A" | "A" | "B";
	startMs: number;
	endMs: number | null;
	frameEndMs: number | null;
	latencyMs: number | null;
	frameLatencyMs: number | null;
	missing: boolean;
	lateArrivalMs: number | null;
	invalid?: string;
	clock: Partial<Record<Session, { offsetMs: number; errorMs: number; driftMs: number }>>;
}

/** One stalled-connection trial. */
export interface StallRecord extends RecordHeader {
	kind: "stall";
	stallMs: number;
	editToDisplayMs: number | null;
	stallEndToDisplayMs: number | null;
	stallStartMs: number;
	stallEndMs: number;
	editOffsetMs: number;
	/** Every connection either proxy accepted from the stall's start until the update landed; only `event-stream` ones are reconnects. */
	connections: Array<{ session: Session; atMs: number; kind: ConnectionKind }>;
	missing: boolean;
	clock: Partial<Record<Session, { offsetMs: number; errorMs: number; driftMs: number }>>;
}

/** Sizes of one sync payload. */
export interface PayloadRecord extends RecordHeader {
	kind: "payload";
	direction: "up" | "down" | "echo";
	rawBytes: number;
	wireBytes: number;
	otherWireBytes: number;
	contentEncoding: string | null;
	gzipBytes: number;
	brotliBytes: number;
}

/** Outcome of a clock-skew trial. */
export interface SkewRecord extends RecordHeader {
	kind: "skew";
	skewMs: number;
	expectedWinner: Session;
	observedWinner: Session | "neither";
	lostWindowMs: number | "over-cap";
	capMs: number | null;
}

/** Result of a convergence property test. */
export interface PropertyRecord extends RecordHeader {
	kind: "property";
	property: string;
	runs: number;
	maxOperations: number;
	replicas: number;
	minReplicas: number;
	passed: boolean;
	counterexample: string | null;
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
	endedAt: string | null;
	commit: string;
	clean: boolean;
	/** Checked-out branch, null on a detached HEAD and missing from runs recorded before it was. */
	branch?: string | null;
	tag: string | null;
	packages: Record<string, string>;
	sources: "workspace";
	lockfileSha256: string;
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
