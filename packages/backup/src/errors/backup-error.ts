/** Base class of `@goodstate/backup` errors */
export class BackupError extends Error {
	public override readonly name: string = "BackupError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
