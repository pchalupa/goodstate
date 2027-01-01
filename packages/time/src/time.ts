import { InvalidatableCache } from "@goodstate/cache/invalidatable-cache";

import { TimestampMalformedError } from "./errors/timestamp-malformed-error";
import { COUNTER_DIGITS, GlobalTime } from "./global-time";

const TIMESTAMP_DELIMITER = "+" as const;
const TIMESTAMP_PATTERN =
	/^((?:\d{4}|[+-]\d{6})-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{3})?)?(?:Z|[+-]\d{2}:\d{2}))\+([0-9a-f]{5})\+([^+]+)$/;

/**
 * Hybrid logical timestamp that orders writes across replicas.
 *
 * @example
 * import { Time } from "@goodstate/time";
 *
 * const first = Time.now();
 * const second = Time.now();
 * second.isAfter(first); // true, even within the same millisecond
 */
export class Time extends GlobalTime {
	readonly #time: number;
	readonly #counter: number;
	readonly #replicaId: string;
	readonly #cachedTimeString = new InvalidatableCache<string>();

	/**
	 * Builds a timestamp from its components.
	 *
	 * @param time Milliseconds since the Unix epoch.
	 * @param counter Integer from `0` to `0xfffff`.
	 * @param replicaId Nonempty ID without `+`. Defaults to this process's ID.
	 */
	constructor(time: number, counter: number, replicaId: string = GlobalTime.replicaId.ensure()) {
		super();

		this.#time = time;
		this.#counter = counter;
		this.#replicaId = replicaId;
	}

	/** Milliseconds since the Unix epoch. */
	public getTime(): number {
		return this.#time;
	}

	/** Breaks ties within the same millisecond. */
	public getCounter(): number {
		return this.#counter;
	}

	/**
	 * Formats a timestamp as `<ISO 8601 time>+<hex counter>+<replica ID>`.
	 *
	 * @example
	 * new Time(1731242350776, 26, "replica-a").toString(); // "2024-11-10T12:39:10.776Z+0001a+replica-a"
	 */
	public override toString(): string {
		return this.#cachedTimeString.ensure(() => {
			const time = GlobalTime.toISOString(this.#time);
			const counter = this.#counter.toString(16).padStart(COUNTER_DIGITS, "0");

			return `${time}${TIMESTAMP_DELIMITER}${counter}${TIMESTAMP_DELIMITER}${this.#replicaId}`;
		});
	}

	/**
	 * Orders by physical time, then counter, then replica ID.
	 *
	 * @example
	 * events.sort((left, right) => left.time.compare(right.time));
	 */
	public compare(other: Time): number {
		if (this.#time !== other.#time) return this.#time - other.#time;

		if (this.#counter !== other.#counter) return this.#counter - other.#counter;

		if (this.#replicaId === other.#replicaId) return 0;

		return this.#replicaId < other.#replicaId ? -1 : 1;
	}

	/** Tests strict ordering, excluding equal timestamps. */
	public isAfter(other: Time): boolean {
		return this.compare(other) > 0;
	}

	/**
	 * Returns a baseline timestamp for defaults that yield to later writes.
	 *
	 * @example
	 * const language = new LWWRegister("en", "language", Time.epoch()); // a default any saved write overrides
	 */
	public static epoch(): Time {
		return new Time(0, 0, "00000000-0000-0000-0000-000000000000");
	}

	/**
	 * Advances the clock even within the same millisecond.
	 *
	 * @throws {CounterOverflowError} If the counter fills before the wall clock advances.
	 */
	public static now(): Time {
		GlobalTime.tick();

		return new Time(GlobalTime.time, GlobalTime.counter);
	}

	/**
	 * Parsing alone leaves the clock unchanged. Call {@link Time.receive} for remote writes.
	 *
	 * @throws {TimestampMalformedError} For an invalid date or timestamp format.
	 *
	 * @example
	 * const remote = Time.fromTimestamp(message.timestamp);
	 * Time.receive(remote);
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

		parsed.#cachedTimeString.ensure(() => timestamp);

		return parsed;
	}
}
