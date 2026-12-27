import { BackupError } from "./backup-error";

/**
 * Raised when a text isn't a goodstate backup this version can read.
 *
 * @example
 * import { Backup } from "@goodstate/backup";
 * import { BackupMalformedError } from "@goodstate/backup/errors/backup-malformed-error";
 *
 * try {
 * 	Backup.import(store, await file.text());
 * } catch (error) {
 * 	if (BackupMalformedError.is(error)) alert("This file isn't a backup.");
 * 	else throw error;
 * }
 */
export class BackupMalformedError extends BackupError {
	public override readonly name = "BackupMalformedError";

	constructor(options?: ErrorOptions) {
		super("The text isn't a goodstate backup this version can read.", options);
	}
}
