/**
 * Base class of `@goodstate/sync-engine` errors.
 *
 * @example
 * import { SyncEngineError } from "@goodstate/sync-engine/errors/sync-engine-error";
 *
 * try {
 * 	await sync.flush();
 * } catch (error) {
 * 	if (SyncEngineError.is(error)) console.warn(error.message);
 * 	else throw error;
 * }
 */
export class SyncEngineError extends Error {
	public override readonly name: string = "SyncEngineError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
