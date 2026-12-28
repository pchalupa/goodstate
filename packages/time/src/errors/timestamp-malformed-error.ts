import { TimeError } from "./time-error";

/**
 * Raised when a timestamp doesn't match the `<ISO 8601 time>+<hex counter>+<replica>` format.
 *
 * @example
 * import { Time } from "@goodstate/time";
 * import { TimestampMalformedError } from "@goodstate/time/errors/timestamp-malformed-error";
 *
 * let savedAt = Time.epoch();
 *
 * try {
 * 	savedAt = Time.fromTimestamp(localStorage.getItem("savedAt") ?? "");
 * } catch (error) {
 * 	if (!TimestampMalformedError.is(error)) throw error;
 * }
 */
export class TimestampMalformedError extends TimeError {
	public override readonly name = "TimestampMalformedError";

	constructor(timestamp: string) {
		super(
			`Timestamp ${JSON.stringify(timestamp)} is malformed. Expected "<ISO 8601 time>+<hex counter>+<replica>", for example "2024-11-10T12:39:10.776Z+00002+9f1d0b07-7a3c-4d1e-9f52-6c2a4e8b1d30".`,
		);
	}
}
