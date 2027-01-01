import { InvalidatableCache } from "@goodstate/cache/invalidatable-cache";
import { Lazy } from "@goodstate/cache/lazy";
import { ID } from "@goodstate/id";

import { CounterOverflowError } from "./errors/counter-overflow-error";
import type { Time } from "./time";

export const COUNTER_DIGITS = 5 as const;

const MAX_COUNTER = 16 ** COUNTER_DIGITS - 1;

/** Shared clock that orders local writes after all previously observed timestamps. */
export class GlobalTime {
	protected static time = 0;
	protected static counter = 0;
	protected static readonly replicaId: Lazy<string> = new Lazy(() => ID.create());

	static readonly #cachedISOString = new InvalidatableCache<string>();

	/** Advance the logical counter while the wall clock lags. */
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
	 * Advances the clock so the next local write sorts after `remote`.
	 *
	 * @example
	 * Time.receive(remote);
	 * Time.now().isAfter(remote); // true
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

	protected static toISOString(time: number): string {
		if (time === GlobalTime.time) {
			return GlobalTime.#cachedISOString.ensure(() => new Date(time).toISOString());
		}

		return new Date(time).toISOString();
	}
}
