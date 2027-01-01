import { BackupError } from "./backup-error";

/**
 * Raised when a backup can't be read or merged.
 *
 * @example
 * import { Backup } from "@goodstate/backup";
 * import { BackupMalformedError } from "@goodstate/backup/errors/backup-malformed-error";
 *
 * try {
 * 	Backup.import(store, await file.text());
 * } catch (error) {
 * 	if (BackupMalformedError.is(error)) console.error("Import failed", error.cause);
 * 	else throw error;
 * }
 */
export class BackupMalformedError extends BackupError {
	public override readonly name = "BackupMalformedError";

	constructor(options?: ErrorOptions) {
		super("The text isn't a goodstate backup this version can read.", options);
	}
}
