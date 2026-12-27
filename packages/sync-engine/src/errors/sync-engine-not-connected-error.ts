import { SyncEngineError } from "./sync-engine-error";

/**
 * Raised when an operation needs a connected engine, such as `flush()` on an idle or disconnected one.
 *
 * @example
 * import { SyncEngineNotConnectedError } from "@goodstate/sync-engine/errors/sync-engine-not-connected-error";
 *
 * try {
 * 	await sync.flush();
 * } catch (error) {
 * 	if (SyncEngineNotConnectedError.is(error)) sync.retry();
 * 	else throw error;
 * }
 */
export class SyncEngineNotConnectedError extends SyncEngineError {
	public override readonly name = "SyncEngineNotConnectedError";

	constructor() {
		super("The sync engine isn't connected");
	}
}
