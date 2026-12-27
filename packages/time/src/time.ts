import { InvalidatableCache } from "@goodstate/cache/invalidatable-cache";

import { TimestampMalformedError } from "./errors/timestamp-malformed-error";
import { COUNTER_DIGITS, GlobalTime } from "./global-time";

const TIMESTAMP_DELIMITER = "+" as const;
const TIMESTAMP_PATTERN =
	/^((?:\d{4}|[+-]\d{6})-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{3})?)?(?:Z|[+-]\d{2}:\d{2}))\+([0-9a-f]{5})\+([^+]+)$/;

/**
 * Hybrid logical clock (HLC) timestamp that orders writes across replicas.
 *
 * @example
 * import { Time } from "@goodstate/time";
 *
 * const saved = Time.fromTimestamp("2024-11-10T12:39:10.776Z+00002+9f1d0b07-7a3c-4d1e-9f52-6c2a4e8b1d30");
 *
 * saved.getTime(); // 1731242350776
 * saved.getCounter(); // 2
 * Time.now().isAfter(saved); // true
 */
export class Time extends GlobalTime {
	/** Physical time in milliseconds since the Unix epoch. */
	private readonly time: number;
	/** Logical counter that orders times sharing a physical time. */
	private readonly counter: number;
	/** Identity of the replica that minted this time. */
	private readonly replicaId: string;
	private readonly cachedTimeString = new InvalidatableCache<string>();

	/**
	 * Creates a time from its parts, such as a fixed time in a test.
	 *
	 * @param time Physical time in milliseconds since the Unix epoch.
	 * @param counter Integer from 0 to `0xfffff`, so the timestamp parses back.
	 * @param replicaId Identity of the minting replica, without `+`. This process's replica id when omitted.
	 */
	constructor(time: number, counter: number, replicaId: string = GlobalTime.replicaId.ensure()) {
		super();

		this.time = time;
		this.counter = counter;
		this.replicaId = replicaId;
	}

	/** Returns the physical time in milliseconds since the Unix epoch. */
	public getTime(): number {
		return this.time;
	}

	/** Returns the logical counter, which orders times sharing a physical time. */
	public getCounter(): number {
		return this.counter;
	}

	/**
	 * Returns the timestamp as `<ISO 8601 time>+<hex counter>+<replica id>`, which {@link Time.fromTimestamp} parses.
	 *
	 * @example
	 * new Time(1731242350776, 26, "replica-a").toString(); // "2024-11-10T12:39:10.776Z+0001a+replica-a"
	 */
	public override toString(): string {
		return this.cachedTimeString.ensure(() => {
			const time = GlobalTime.toISOString(this.time);
			const counter = this.counter.toString(16).padStart(COUNTER_DIGITS, "0");

			return `${time}${TIMESTAMP_DELIMITER}${counter}${TIMESTAMP_DELIMITER}${this.replicaId}`;
		});
	}

	/**
	 * Orders this time against another by physical time, counter, then replica id.
	 *
	 * @example
	 * events.sort((left, right) => left.time.compare(right.time));
	 */
	public compare(other: Time): number {
		if (this.time !== other.time) return this.time - other.time;

		if (this.counter !== other.counter) return this.counter - other.counter;

		if (this.replicaId === other.replicaId) return 0;

		return this.replicaId < other.replicaId ? -1 : 1;
	}

	/** Checks whether this time orders strictly after `other`. */
	public isAfter(other: Time): boolean {
		return this.compare(other) > 0;
	}

	/**
	 * Returns the Unix epoch with a zero counter and replica id, so a value stamped with it loses to every real write.
	 *
	 * @example
	 * const language = new LWWRegister("en", "language", Time.epoch()); // a default any saved write overrides
	 */
	public static epoch(): Time {
		return new Time(0, 0, "00000000-0000-0000-0000-000000000000");
	}

	/**
	 * Returns the current time, after every time minted or received before, even within the same millisecond.
	 *
	 * @throws {CounterOverflowError} When the counter runs out before the wall clock moves forward.
	 */
	public static now(): Time {
		GlobalTime.tick();

		return new Time(GlobalTime.time, GlobalTime.counter);
	}

	/**
	 * Parses a `<ISO 8601 time>+<hex counter>+<replica id>` timestamp, as {@link Time.toString} writes it.
	 *
	 * Parsing doesn't advance the clock, so pass a time from another replica to {@link Time.receive} as well.
	 *
	 * @throws {TimestampMalformedError} When the timestamp doesn't match the format.
	 */
	public static fromTimestamp(timestamp: string): Time {
		const [, physical, logical, replicaId] = timestamp.match(TIMESTAMP_PATTERN) ?? [];

		if (!physical || !logical || !replicaId) throw new TimestampMalformedError(timestamp);

		const time = Date.parse(physical);
		const counter = Number.parseInt(logical, 16);

		if (!Number.isFinite(time) || !Number.isFinite(counter)) {
			throw new TimestampMalformedError(timestamp);
		}

		const parsed = new Time(time, counter, replicaId);

		parsed.cachedTimeString.ensure(() => timestamp);

		return parsed;
	}
}
