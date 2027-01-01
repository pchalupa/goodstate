import { TimeError } from "./time-error";

/**
 * Raised when the logical counter exceeds `0xfffff`. Check for clock rollback or a peer clock far ahead.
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
