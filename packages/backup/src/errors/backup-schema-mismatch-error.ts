import { BackupError } from "./backup-error";

/**
 * Raised when a backup was written with a schema the store's schema can't hold.
 *
 * @example
 * import { Backup } from "@goodstate/backup";
 * import { BackupSchemaMismatchError } from "@goodstate/backup/errors/backup-schema-mismatch-error";
 *
 * try {
 * 	Backup.import(store, await file.text());
 * } catch (error) {
 * 	if (BackupSchemaMismatchError.is(error)) alert("This backup doesn't fit this version of the app.");
 * 	else throw error;
 * }
 */
export class BackupSchemaMismatchError extends BackupError {
	public override readonly name = "BackupSchemaMismatchError";

	constructor(options?: ErrorOptions) {
		super("The backup was written with a schema the store can't hold.", options);
	}
}
