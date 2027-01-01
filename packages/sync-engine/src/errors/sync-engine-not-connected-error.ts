import { SyncEngineError } from "./sync-engine-error";

/**
 * Raised when an operation such as `flush()` requires a connection.
 *
 * @example
 * import { SyncEngineNotConnectedError } from "@goodstate/sync-engine/errors/sync-engine-not-connected-error";
 *
 * try {
 * 	await sync.flush();
 * } catch (error) {
 * 	if (SyncEngineNotConnectedError.is(error)) console.warn("Changes may still be pending.");
 * 	else throw error;
 * }
 */
export class SyncEngineNotConnectedError extends SyncEngineError {
	public override readonly name = "SyncEngineNotConnectedError";

	constructor() {
		super("The sync engine isn't connected");
	}
}
