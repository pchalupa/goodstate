/**
 * Base class of `@goodstate/backup` errors.
 *
 * @example
 * import { Backup } from "@goodstate/backup";
 * import { BackupError } from "@goodstate/backup/errors/backup-error";
 *
 * try {
 * 	Backup.import(store, await file.text());
 * } catch (error) {
 * 	if (BackupError.is(error)) alert(error.message);
 * 	else throw error;
 * }
 */
export class BackupError extends Error {
	public override readonly name: string = "BackupError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
