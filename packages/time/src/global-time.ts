import { InvalidatableCache } from "@goodstate/cache/invalidatable-cache";
import { Lazy } from "@goodstate/cache/lazy";
import { ID } from "@goodstate/id";

import { CounterOverflowError } from "./errors/counter-overflow-error";
import type { Time } from "./time";

export const COUNTER_DIGITS = 5;

const MAX_COUNTER = 16 ** COUNTER_DIGITS - 1;

export class GlobalTime {
	/** Physical time in milliseconds */
	protected static time = 0;
	/** Logical time */
	protected static counter = 0;
	/** Identity of the replica this process stamps onto every time it mints, generated on first use */
	protected static readonly replicaId: Lazy<string> = new Lazy(() => ID.create());
	private static cachedISOString = new InvalidatableCache<string>();

	/**
	 * Moves the shared clock to the present, keeping the logical time inside the timestamp field.
	 *
	 * @throws {CounterOverflowError} When the logical time has nowhere left to grow.
	 */
	protected static tick(): void {
		const currentTime = Date.now();

		if (currentTime > GlobalTime.time) {
			GlobalTime.time = currentTime;
			GlobalTime.counter = 0;
			GlobalTime.cachedISOString.invalidate();
		} else {
			if (GlobalTime.counter >= MAX_COUNTER) throw new CounterOverflowError(GlobalTime.counter + 1, MAX_COUNTER);

			GlobalTime.counter++;
		}
	}

	/**
	 * Advances the clock to a newer remote time.
	 *
	 * @example
	 * Time.receive(Time.fromTimestamp(message.timestamp));
	 */
	public static receive(remote: Time): void {
		const time = remote.getTime();
		const counter = remote.getCounter();

		if (time > GlobalTime.time) GlobalTime.cachedISOString.invalidate();

		if (time > GlobalTime.time || (time === GlobalTime.time && counter > GlobalTime.counter)) {
			GlobalTime.time = time;
			GlobalTime.counter = counter;
		}
	}

	/** Formats `time` as an ISO date, reusing the clock's own formatting when `time` is the clock's current physical time. */
	protected static toISOString(time: number): string {
		if (time === GlobalTime.time) {
			return GlobalTime.cachedISOString.ensure(() => new Date(time).toISOString());
		}

		return new Date(time).toISOString();
	}
}
