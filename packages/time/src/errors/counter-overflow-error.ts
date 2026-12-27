import { TimeError } from "./time-error";

/**
 * Raised when the logical counter leaves the range the timestamp field holds.
 *
 * Minting over a million times within one millisecond is out of reach, so the limit points to a received time far
 * ahead of the wall clock, or to a wall clock set back.
 *
 * @example
 * import { Time } from "@goodstate/time";
 * import { CounterOverflowError } from "@goodstate/time/errors/counter-overflow-error";
 *
 * try {
 * 	Time.now();
 * } catch (error) {
 * 	if (!CounterOverflowError.is(error)) throw error;
 *
 * 	console.error("The clock runs far ahead of the wall clock.", error);
 * }
 */
export class CounterOverflowError extends TimeError {
	public override readonly name = "CounterOverflowError";

	constructor(counter: number, max: number) {
		super(
			`Logical counter ${counter} is not an integer between 0 and ${max}. Reaching the upper bound means clock drift, not throughput.`,
		);
	}
}
