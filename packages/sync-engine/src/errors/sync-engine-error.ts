/** Base class of `@goodstate/sync-engine` errors */
export class SyncEngineError extends Error {
	public override readonly name: string = "SyncEngineError";
}
