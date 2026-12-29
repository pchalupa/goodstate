import { InvalidatableCache } from "@goodstate/cache/invalidatable-cache";
import { Lazy } from "@goodstate/cache/lazy";
import { ID } from "@goodstate/id";

import { CounterOverflowError } from "./errors/counter-overflow-error";
import type { Time } from "./time";

/** Hex digits of the logical counter in a timestamp, which caps the counter at `0xfffff`. */
export const COUNTER_DIGITS = 5 as const;

const MAX_COUNTER = 16 ** COUNTER_DIGITS - 1;

/** Process-wide hybrid logical clock that keeps every new {@link Time} after the times minted or received before. */
export class GlobalTime {
	/** Physical time of the latest time minted or received, in milliseconds since the Unix epoch. */
	protected static time = 0;
	/** Logical counter of the latest time minted or received. */
	protected static counter = 0;
	/** Identity of the replica this process stamps onto every time it mints, generated on first use. */
	protected static readonly replicaId: Lazy<string> = new Lazy(() => ID.create());

	static readonly #cachedISOString = new InvalidatableCache<string>();

	/** Catches up with the wall clock, or bumps the counter while it lags, throwing once the counter is full. */
	protected static tick(): void {
		const currentTime = Date.now();

		if (currentTime > GlobalTime.time) {
			GlobalTime.time = currentTime;
			GlobalTime.counter = 0;
			GlobalTime.#cachedISOString.invalidate();
		} else {
			if (GlobalTime.counter >= MAX_COUNTER) throw new CounterOverflowError(GlobalTime.counter + 1, MAX_COUNTER);

			GlobalTime.counter++;
		}
	}

	/**
	 * Advances the clock to `remote` when it's newer, so every time minted afterwards orders after it.
	 *
	 * @example
	 * Time.receive(Time.fromTimestamp(message.timestamp));
	 */
	public static receive(remote: Time): void {
		const time = remote.getTime();
		const counter = remote.getCounter();

		if (time > GlobalTime.time) GlobalTime.#cachedISOString.invalidate();

		if (time > GlobalTime.time || (time === GlobalTime.time && counter > GlobalTime.counter)) {
			GlobalTime.time = time;
			GlobalTime.counter = counter;
		}
	}

	/** Formats `time` as an ISO date, cached while `time` is the clock's current physical time. */
	protected static toISOString(time: number): string {
		if (time === GlobalTime.time) {
			return GlobalTime.#cachedISOString.ensure(() => new Date(time).toISOString());
		}

		return new Date(time).toISOString();
	}
}
