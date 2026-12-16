/** Base class of `@goodstate/backup` errors */
export class BackupError extends Error {
	public override readonly name: string = "BackupError";
}
