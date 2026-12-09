import { SyncEngineError } from "./sync-engine-error";

/** Raised when an operation needs a connected engine, such as `flush()` on an idle or disconnected one. */
export class SyncEngineNotConnectedError extends SyncEngineError {
	public override readonly name = "SyncEngineNotConnectedError";

	constructor() {
		super("The sync engine isn't connected");
	}
}
